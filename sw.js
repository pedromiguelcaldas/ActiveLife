// ActiveLife · recebe as notificações e abre a app no sítio certo
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(x){d={title:'ActiveLife',body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'ActiveLife',{body:d.body||'',icon:'icon-180.png',badge:'icon-180.png',tag:d.tag||undefined,data:{url:d.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if('focus' in c){c.navigate&&c.navigate(url);return c.focus()}}
    return clients.openWindow(url);
  }));
});
