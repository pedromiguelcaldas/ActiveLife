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

const kv=Object.fromEntries((await rpc('widget_kv',{t:codigo,ks:['push','push:margin','dia:'+hoje]})).map(r=>[r.k,r.v]));
const feitos=new Set((await rpc('widget_marcas',{t:codigo})).map(r=>r.id));
const ok=x=>x&&x.endpoint;const sub=ok(kv.push)?kv.push:null,subM=ok(kv['push:margin'])?kv['push:margin']:null;
if(!sub&&!subM){console.log('Ainda não ativaste as notificações em nenhuma app (Conta → Notificações).');process.exit(0)}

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
// limite do mês para o dia a dia (as mesmas contas da app; se a app já guardou os valores do mês, usa-os)
const limite=(c,M,MK,n)=>{const md=(a,b)=>{const[y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);return(y2-y1)*12+(m2-m1)};if(M.wv&&isFinite(M.wv.Ld))return n(M.wv.Ld)+n(M.wv.sup);const sr=n(c.inc&&c.inc.sal),sal=M.sal!=null?n(M.sal):sr;
  return Math.max(0,sr+Math.min(0,sal-sr)+n(c.inc&&c.inc.renda)-(c.fixM||[]).reduce((a,f)=>a+n(f.v)/(n(f.f)||1),0)-(c.fixA||[]).reduce((a,f)=>a+n(f.v),0)/12
    -(c.plFund==='mes'?(c.planos||[]).filter(p=>!p.feito).reduce((a,p)=>a+n(p.v)/Math.max(1,(p.k?md(MK,p.k):0)+1),0):0)-n(c.meta))};
const plafond=(c,M,MK,D,L,n)=>{const y=+MK.slice(0,4),m=+MK.slice(5,7),dim=new Date(y,m,0).getDate(),SUP=M.wv&&isFinite(M.wv.sup)?n(M.wv.sup):Math.min(L,n(c.sup!=null?c.sup:(c.orc||{}).super)+n(c.hh)),Ld=L-SUP,ns={},sp={};
  (M.g||[]).filter(x=>!x.p&&!x.w).forEach(x=>{const d=+x.d.slice(8,10);if(SUP&&(x.c==='super'||x.c==='lar'))sp[d]=(sp[d]||0)+n(x.v);else ns[d]=(ns[d]||0)+n(x.v)});
  const segs=[];let a=1;for(let d=1;d<=dim;d++){if(new Date(Date.UTC(y,m-1,d)).getUTCDay()===0||d===dim){let t=0;for(let i=a;i<=d;i++)t+=sp[i]||0;segs.push({b:d,delta:SUP*(d-a+1)/dim-t});a=d+1}}
  let cum=0;for(let i=1;i<=D;i++)cum+=ns[i]||0;return {resto:Math.round(Ld*D/dim+segs.filter(g=>g.b<D).reduce((t,g)=>t+g.delta,0)-cum),hj:ns[D]||0}};
// Gastos: empurrão nas noites de sexta, sábado e domingo
const wd=new Date(hoje+'T12:00').getDay();
if(modo==='noite'&&[5,6,0].includes(wd)){try{
  const MK=hoje.slice(0,7),g=Object.fromEntries((await rpc('widget_kv',{t:codigo,ks:['gastos:cfg','gastos:'+MK]})).map(r=>[r.k,r.v]));
  const c=g['gastos:cfg'],M=g['gastos:'+MK]||{g:[]},n=v=>Number(v)||0;
  if(c&&!(M.r||[]).includes(hoje)){
    const md=(a,b)=>{const[y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);return(y2-y1)*12+(m2-m1)};
    const L=limite(c,M,MK,n);
    const D=+hoje.slice(8,10),dim=new Date(+MK.slice(0,4),+MK.slice(5,7),0).getDate(),gs=(M.g||[]).filter(x=>!x.p&&!x.w);
    const {resto,hj}=plafond(c,M,MK,D,L,n),dia={5:'Sexta',6:'Sábado',0:'Domingo'}[wd];
    msgs.push({title:`${dia} à noite 🍕`,body:resto>0?`Ainda tens ${resto} € para hoje. Um Uber Eats leva ~25 € — e se cozinhares em casa?`:`Hoje já passaste o limite. Jantar em casa e amanhã recuperas.`,url:'./gastos/',tag:'gastos'});
  }}catch(e){console.log('Gastos:',e.message)}}
// Gastos: fecho do dia (22h) e lembrete de ontem (9h)
if(modo==='fecho'||modo==='ontem'){try{
  const ontem=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon'}).format(new Date(Date.now()-864e5));
  const dia=modo==='fecho'?hoje:ontem,MK=dia.slice(0,7);
  const g=Object.fromEntries((await rpc('widget_kv',{t:codigo,ks:['gastos:cfg','gastos:'+MK]})).map(r=>[r.k,r.v]));
  const c=g['gastos:cfg'],M=g['gastos:'+MK]||{g:[]},n=v=>Number(v)||0;
  if(c&&!(M.z||[]).includes(dia)){
    const md=(a,b)=>{const[y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);return(y2-y1)*12+(m2-m1)};
    const L=limite(c,M,MK,n);
    const D=+dia.slice(8,10),dim=new Date(+MK.slice(0,4),+MK.slice(5,7),0).getDate(),gs=(M.g||[]).filter(x=>!x.p&&!x.w);
    const {resto,hj}=plafond(c,M,MK,D,L,n);
    msgs.push(modo==='fecho'
      ?{title:'Como correu hoje? 🌙',body:hj?`Registaste ${Math.round(hj)} € hoje. Falta alguma coisa? Fecha o dia em 30 segundos.`:`Ainda tens ${resto} € no plafond. Não gastaste nada? Um toque e fica fechado ⭐`,url:'./gastos/#fecho='+dia,tag:'fecho'}
      :{title:'Ontem ficou por fechar 📝',body:hj?`Já tens ${Math.round(hj)} € registados. Confirma e fecha o dia.`:'Gastaste alguma coisa ontem? Um toque se não gastaste nada.',url:'./gastos/#fecho='+dia,tag:'fecho'});
  }}catch(e){console.log('Gastos:',e.message)}}
// Gastos: fixos variáveis por atualizar (7 e 2 dias antes do fim do mês)
if(modo==='fixos'){try{const MK=hoje.slice(0,7),D=+hoje.slice(8,10),dim=new Date(+MK.slice(0,4),+MK.slice(5,7),0).getDate();
  // gastos anuais: aviso 7 dias antes do mês e no dia 1
  if(D===1||D===dim-7){const g0=Object.fromEntries((await rpc('widget_kv',{t:codigo,ks:['gastos:cfg']})).map(r=>[r.k,r.v]));const c0=g0['gastos:cfg'];
    const mm=D===1?+MK.slice(5,7):(+MK.slice(5,7)%12)+1,its=c0?(c0.fixA||[]).filter(f=>+f.m===mm&&Number(f.v)>0):[];
    if(its.length){const tot=its.reduce((a,f)=>a+Number(f.v),0),eu=v=>Math.round(v)+' €';
      msgs.push({title:D===1?'Este mês tens gastos anuais':'No próximo mês tens gastos anuais',body:`${its.map(f=>`${f.n} ${eu(f.v)}`).join(', ')}${its.length>1?` · total ${eu(tot)}`:''}. Sai do mealheiro dos gastos anuais.`,url:'./gastos/#planos',tag:'anuais'})}}
  if(D===dim-7||D===dim-2){const g=Object.fromEntries((await rpc('widget_kv',{t:codigo,ks:['gastos:cfg','gastos:'+MK]})).map(r=>[r.k,r.v]));const c=g['gastos:cfg'],M=g['gastos:'+MK]||{};
    const isVar=f=>f.var!=null?!!f.var:/luz|g[áa]s|[áa]gua|psic|activeflow/i.test(f.n||'');const falta=c?(c.fixM||[]).filter(f=>isVar(f)&&!(M.fxv&&M.fxv[f.id]!=null)).map(f=>f.n):[];
    if(falta.length)msgs.push({title:'Fixos por atualizar',body:`Ainda não puseste quanto pagaste de ${falta.slice(0,4).join(', ').toLowerCase()}${falta.length>4?'…':''}.`,url:'./gastos/#fixos',tag:'fixos'})}
}catch(e){console.log('Gastos:',e.message)}}
if(modo==='compras')msgs.push({title:'Nova semana de compras',body:'Revê o que tens em casa antes de ires às compras.',url:'./#novasemana',tag:'compras'});
if(modo==='teste')msgs.push({title:'ActiveLife',body:'As notificações estão a funcionar ✓',url:'./',tag:'teste'});

webpush.setVapidDetails('https://pedromiguelcaldas.github.io/ActiveLife/',VAPID_PUBLICA,privada);
// As notificações dos gastos vão para a Margin (se lá estiverem ligadas); as outras para a ActiveLife.
const GT=new Set(['gastos','fecho','anuais','fixos']);
const destinos=m=>{const L=[];const margin=GT.has(m.tag)||m.tag==='teste';
  if(margin&&subM)L.push([subM,{...m,url:String(m.url||'./').replace(/^\.\/gastos\//,'./'),title:m.tag==='teste'?'Margin':m.title},'Margin']);
  if(sub&&(!GT.has(m.tag)||!subM))L.push([sub,m,'ActiveLife']);return L};
for(const m of msgs)for(const [s0,mm,app] of destinos(m)){
  try{await webpush.sendNotification(s0,JSON.stringify(mm),{TTL:6*3600});console.log('Enviada ('+app+'):',mm.title)}
  catch(e){console.log('Falhou ('+app+'):',e.statusCode,e.body||e.message);if(e.statusCode===404||e.statusCode===410)console.log('O iPhone deixou de aceitar: volta a ligar as notificações na '+app+'.')}
}
if(!msgs.length)console.log('Nada para enviar agora ('+modo+').');
