// Bộ nhớ đệm: giao diện lấy mạng trước; dữ liệu (data/, lib/) dùng bản đã lưu và cập nhật ngầm; giọng mẫu (audio/) lưu lâu dài.
const C='luyennoi-v29', D='luyennoi-data', A='luyennoi-audio';
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','app.js?v=29','pitch.js','manifest.json','icon.svg']))); self.skipWaiting(); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^luyennoi-v\d+$/.test(k)&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
const put=(name,req,res)=>{ if(res&&res.ok){ const cl=res.clone(); caches.open(name).then(c=>c.put(req,cl)); } return res; };
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/__tts/')) return;
  if(/\/audio\//.test(u.pathname)){ e.respondWith(caches.open(A).then(c=>c.match(e.request)).then(r=>r||fetch(e.request).then(res=>put(A,e.request,res)))); return; }
  if(/\/(data|lib)\//.test(u.pathname)){ // dùng bản đã lưu ngay, đồng thời tải bản mới cho lần sau
    e.respondWith(caches.open(D).then(c=>c.match(e.request)).then(r=>{ const net=fetch(e.request).then(res=>put(D,e.request,res)).catch(()=>r); if(r){ e.waitUntil(net.catch(()=>{})); return r; } return net; })); return; }
  e.respondWith(fetch(e.request).then(res=>put(C,e.request,res)).catch(()=>caches.match(e.request))); });
