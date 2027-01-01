// ActiveLife · função "coach" (Supabase Edge Function)
// Lê prints do Strava e fotos de comida com a IA da Anthropic.
// Segredos a definir no Supabase: ANTHROPIC_API_KEY e OWNER_EMAIL (o teu email da app).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });

const RUN_SYS = `És o treinador de corrida do Pedro. Escreves em português de Portugal, de forma curta, calorosa e direta (tratas por tu).
Objetivo: Meia Maratona de Barcelona a 14 de fevereiro de 2027. Plano de prova: primeiros 5 km a 6:30/km, depois 6:20/km.
Às terças/quartas faz ActiveFlow (força) e o plano de corrida tem fáceis, séries, ritmo forte e longas.
Recebes prints do Strava (resumo, voltas, frequência cardíaca) e o treino que estava planeado.
1. Lê os números dos prints. Não inventes: se não vês um valor, usa null.
2. Compara com o planeado (ritmo, distância, duração, esforço). Nas corridas fáceis, ir muito mais rápido do que o previsto não é bom sinal por si só: explica porquê e o que fazer.
3. Sugere ajustes só quando os dados o justificam, e só nos treinos futuros que te são dados (usa o id exato).
   Campos possíveis: "pace" (mesmo formato do plano, ex.: "6:50" ou "5:40 nas séries"), "time" (ex.: "≈ 45 min"), "km" (número), "title", "desc".
   Sê conservador: no máximo 3 ajustes, e nunca aumentes o volume semanal mais de 10%.
Responde APENAS com JSON válido, sem texto à volta, neste formato:
{"dados":{"distancia":"6,1 km"|null,"tempo":"38:40"|null,"ritmo":"6:20/km"|null,"fc":"152 bpm"|null,"outros":"texto curto"|null},
 "resumo":"1 ou 2 frases",
 "bem":["até 3 pontos curtos"],
 "melhorar":["até 3 pontos curtos"],
 "ajustes":[{"id":"a1d1","campo":"pace","valor":"6:40","porque":"frase curta"}]}`;

const MEAL_SYS = `És o nutricionista do Pedro. Escreves em português de Portugal, curto e prático (tratas por tu).
Ele é intolerante à lactose, treina para uma meia maratona e tem uma meta de proteína de 144 g por dia.
Recebes uma ou mais fotos de uma refeição e/ou uma descrição. Identifica os alimentos, estima as quantidades e calcula a proteína e as calorias.
Se houver algo com lactose, avisa na nota. Se não conseguires ver bem, diz na confiança.
Responde APENAS com JSON válido, sem texto à volta, neste formato:
{"nome":"nome curto da refeição","itens":[{"n":"alimento","q":"quantidade estimada"}],"prot":30,"kcal":520,"nota":"1 frase útil (o que faltou, o que juntar)","confianca":"alta"|"média"|"baixa"}`;

function parseJSON(t: string) {
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s < 0 || e < s) throw new Error("resposta sem JSON");
  return JSON.parse(t.slice(s, e + 1));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out({ error: "Só POST." }, 405);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return out({ error: "Falta a chave ANTHROPIC_API_KEY nos segredos do Supabase." }, 500);

  // só o dono da app pode usar a chave
  const auth = req.headers.get("authorization") || "";
  const apikey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const ur = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { authorization: auth, apikey } });
  if (!ur.ok) return out({ error: "Tens de ter a sessão iniciada na app." }, 401);
  const user = await ur.json();
  const owner = (Deno.env.get("OWNER_EMAIL") || "").trim().toLowerCase();
  if (!owner || String(user.email || "").toLowerCase() !== owner) return out({ error: "Esta conta não pode usar a análise." }, 403);

  let body: any;
  try { body = await req.json(); } catch { return out({ error: "Pedido inválido." }, 400); }
  const kind = body.kind === "meal" ? "meal" : "run";
  const imgs: string[] = (Array.isArray(body.images) ? body.images : []).slice(0, 4);
  if (kind === "run" && !imgs.length) return out({ error: "Falta o print do Strava." }, 400);
  if (kind === "meal" && !imgs.length && !String(body.text || "").trim()) return out({ error: "Falta a foto ou a descrição." }, 400);

  const content: any[] = imgs.map((d) => ({
    type: "image",
    source: { type: "base64", media_type: "image/jpeg", data: String(d).replace(/^data:image\/\w+;base64,/, "") },
  }));
  content.push({ type: "text", text: JSON.stringify(body.ctx || {}) + (body.text ? "\n\nNota do Pedro: " + String(body.text).slice(0, 800) : "") });

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("MODEL") || "claude-sonnet-5-5",
      max_tokens: 1500,
      system: kind === "run" ? RUN_SYS : MEAL_SYS,
      messages: [{ role: "user", content }],
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return out({ error: "A IA não respondeu: " + (j?.error?.message || r.status) }, 502);
  const text = (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  try { return out({ ok: true, kind, result: parseJSON(text) }); }
  catch { return out({ error: "Não percebi a resposta da IA. Tenta outra vez." }, 502); }
});
