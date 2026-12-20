// Atualiza os preços do Mercadona (Barcelona, armazém bcn1) uma vez por dia.
// Corre no GitHub Actions. Lê precos/produtos.json e escreve precos/atual.json e precos/historico.json.
import fs from 'node:fs';
const DIR = new URL('./', import.meta.url);
const ids = JSON.parse(fs.readFileSync(new URL('produtos.json', DIR)));
const atualF = new URL('atual.json', DIR), histF = new URL('historico.json', DIR);
const atual = fs.existsSync(atualF) ? JSON.parse(fs.readFileSync(atualF)) : { precos: {}, ref: null };
const hist = fs.existsSync(histF) ? JSON.parse(fs.readFileSync(histF)) : [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function preco(id) {
  for (let t = 0; t < 2; t++) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 10000);
      const r = await fetch(`https://tienda.mercadona.es/api/products/${id}/?lang=es&wh=bcn1`, {
        signal: ctl.signal,
        headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'Accept-Language': 'es-ES,es;q=0.9' }
      });
      clearTimeout(to);
      if (r.ok) { const j = await r.json(); const p = parseFloat(j?.price_instructions?.unit_price); if (p > 0) return p; }
      await sleep(3000);
    } catch (e) { await sleep(3000); }
  }
  return null;
}

const hoje = new Date().toISOString().slice(0, 10);
const segunda = new Date().getUTCDay() === 1;
// à segunda-feira, os preços que havia passam a ser a referência da semana
if (!atual.ref || (segunda && atual.ref.data !== hoje)) atual.ref = { data: hoje, precos: { ...atual.precos } };

const novos = { ...atual.precos }, falhou = [];
for (const [k, id] of Object.entries(ids)) {
  const p = await preco(id);
  if (p == null) falhou.push(k); else novos[k] = p;
  await sleep(700);
}
const ok = Object.keys(ids).length - falhou.length;
if (ok > 0) {
  atual.precos = novos; atual.atualizado = new Date().toISOString();
  hist.push({ data: hoje, precos: novos });
  while (hist.length > 120) hist.shift();
  fs.writeFileSync(histF, JSON.stringify(hist));
}
atual.fonte = 'tienda.mercadona.es (bcn1)'; atual.ok = ok; atual.falhou = falhou; atual.tentativa = new Date().toISOString();
fs.writeFileSync(atualF, JSON.stringify(atual, null, 1));
console.log(`Preços: ${ok} atualizados, ${falhou.length} falharam${falhou.length ? ': ' + falhou.join(', ') : ''}`);
