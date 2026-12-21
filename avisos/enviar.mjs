// ActiveLife · envia as notificações para o iPhone (corre no GitHub Actions)
// Segredos precisos no repositório: AVISOS_CODIGO (o código do widget) e VAPID_PRIVADA.
import fs from 'node:fs';
import webpush from 'web-push';

const SB='https://mdhfugonrlhppnqfxqkg.supabase.co',KEY='sb_publishable_ciIZcZE4j__G0RRhX3b-wg_D_QB0RVt';
const VAPID_PUBLICA='BAFS676Wvh2rWUZ5tLDtizSg-sjYnmeLR_CGve0M8HHqHmz3DEOc7bogTUS6mJkM_yH6vmk558p4OQCPORvw71g';
const codigo=(process.env.AVISOS_CODIGO||'').trim(),privada=(process.env.VAPID_PRIVADA||'').trim();
const modo=process.argv[2]||'teste',META=144;
if(!codigo||!privada){console.log('Faltam os segredos AVISOS_CODIGO e/ou VAPID_PRIVADA.');process.exit(1)}
if(!/^[0-9a-f-]{36}$/i.test(codigo)){console.log('O segredo AVISOS_CODIGO não é um código válido ('+codigo.length+' caracteres). Entra na conta da app, carrega em Copiar código e cola esse texto no segredo.');process.exit(1)}

const rpc=async(fn,body)=>{const r=await fetch(`${SB}/rest/v1/rpc/${fn}`,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error(fn+': '+r.status+' '+await r.text());return r.json()};
const hoje=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon'}).format(new Date());
const amanha=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon'}).format(new Date(Date.now()+864e5));
const plano=JSON.parse(fs.readFileSync('plano.json','utf8')).dias;
const dia=k=>plano.find(d=>d.date===k);

const kv=Object.fromEntries((await rpc('widget_kv',{t:codigo,ks:['push','dia:'+hoje]})).map(r=>[r.k,r.v]));
const feitos=new Set((await rpc('widget_marcas',{t:codigo})).map(r=>r.id));
const sub=kv.push;
if(!sub||!sub.endpoint){console.log('Ainda não ativaste as notificações na app (Conta → Ativar notificações).');process.exit(0)}

const titulo=d=>d.type==='rest'?'Descanso':d.type==='af'?'Força · ActiveFlow':`${d.head} · ${d.kind}`;
const detalhe=d=>d.type==='af'?'30 min de força no ActiveFlow.':d.stats.filter(s=>s[1]).slice(1).map(s=>s[1]).join(' · ');
const msgs=[];
const t=dia(hoje);
if(modo==='manha'&&t){
  if(t.type==='rest'){const a=dia(amanha);msgs.push({title:'Hoje é dia de descanso',body:a&&a.type!=='rest'?`Amanhã: ${titulo(a)}.`:'Aproveita para recuperar.',url:'./',tag:'treino'})}
  else msgs.push({title:`Hoje: ${titulo(t)}`,body:detalhe(t),url:'./',tag:'treino'});
}
if(modo==='noite'){
  const p=Math.round(Object.values(kv['dia:'+hoje]||{}).reduce((a,x)=>a+(x&&x.p||0),0));
  if(p<META)msgs.push({title:p?`Proteína: ${p} g de ${META} g`:'Proteína de hoje',body:p?`Faltam ${META-p} g. Um batido, ou 2 ovos cozidos e uma lata de atum, ajudam.`:'Ainda não registaste refeições hoje.',url:'./#comida',tag:'proteina'});
  if(t&&t.type!=='rest'&&!feitos.has(t.id))msgs.push({title:'Marcaste o treino de hoje?',body:titulo(t),url:'./',tag:'marcar'});
}
if(modo==='compras')msgs.push({title:'Nova semana de compras',body:'Revê o que tens em casa antes de ires às compras.',url:'./#novasemana',tag:'compras'});
if(modo==='teste')msgs.push({title:'ActiveLife',body:'As notificações estão a funcionar ✓',url:'./',tag:'teste'});

webpush.setVapidDetails('https://pedromiguelcaldas.github.io/ActiveLife/',VAPID_PUBLICA,privada);
for(const m of msgs){
  try{await webpush.sendNotification(sub,JSON.stringify(m),{TTL:6*3600});console.log('Enviada:',m.title)}
  catch(e){console.log('Falhou:',e.statusCode,e.body||e.message);if(e.statusCode===404||e.statusCode===410)console.log('O iPhone deixou de aceitar: volta a carregar em "Ativar notificações" na app.')}
}
if(!msgs.length)console.log('Nada para enviar agora ('+modo+').');
