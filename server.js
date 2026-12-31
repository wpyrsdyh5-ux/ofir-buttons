const http=require('http'),{WebSocketServer}=require('ws');
const rooms={};
const html=`<!doctype html><html lang=he dir=rtl><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>האפליקציות של אופיר</title><style>body{background:#000;color:#fff;font-family:Arial;padding:20px}
input,button{font-size:22px;padding:14px;border-radius:14px;border:0}button{background:#8b0000;color:#fff}
.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}.app{aspect-ratio:1;background:#1a1a1a;border-radius:18px;display:flex;align-items:center;justify-content:center}
img{width:68%;height:68%;object-fit:contain}</style>
<div id=login style="text-align:center;margin-top:80px"><h1>קוד חיבור</h1><input id=code inputmode=numeric><br><br><button onclick=go()>התחבר</button><p id=st></p></div>
<div class=grid id=grid></div>
<script>let ws,code;
async function wake(){try{await navigator.wakeLock.request('screen')}catch(e){}}
function go(){code=document.getElementById('code').value;wake();document.getElementById('st').textContent='מתחבר...';
ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host+'/?code='+code+'&role=phone');
ws.onopen=()=>document.getElementById('st').textContent='מחובר, מחכה למחשב';
ws.onmessage=e=>{let apps=JSON.parse(e.data);
document.getElementById('login').style.display='none';
document.getElementById('grid').innerHTML=apps.map(a=>'<div class=app data-a="'+a+'" onclick="ws.send(this.dataset.a)"><img src="https://cdn.simpleicons.org/'+a.toLowerCase().replace(/[^a-z0-9]/g,'')+'"></div>').join('')}}
document.addEventListener('touchstart',wake);</script>`;
const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');res.end(html)});
const wss=new WebSocketServer({server});
wss.on('connection',(ws,req)=>{
 const u=new URL(req.url,'http://x'),code=u.searchParams.get('code'),role=u.searchParams.get('role');
 rooms[code]=rooms[code]||{};rooms[code][role]=ws; if(role=='phone'&&rooms[code].apps)ws.send(rooms[code].apps);
 ws.on('message',m=>{
  if(role=='pc'){rooms[code].apps=m.toString(); if(rooms[code].phone)rooms[code].phone.send(m.toString())}
  if(role=='phone'&&rooms[code].pc)rooms[code].pc.send(m.toString());
 });
});
server.listen(process.env.PORT||3000);
