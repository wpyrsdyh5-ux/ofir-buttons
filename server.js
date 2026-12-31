const http=require('http'),{WebSocketServer}=require('ws');
const rooms={};
const iconMap={spotify:'spotify',steam:'steam',discord:'discord',roblox:'roblox',telegram:'telegram',whatsapp:'whatsapp',youtube:'youtube',brave:'brave',chrome:'googlechrome',edge:'microsoftedge',obs:'obsstudio',twitch:'twitch',epicgames:'epicgames',minecraft:'minecraft',fortnite:'fortnite',valorant:'valorant',instagram:'instagram',tiktok:'tiktok',facebook:'facebook',netflix:'netflix',zoom:'zoom',vlc:'vlcmediaplayer',firefox:'firefox',opera:'opera',notion:'notion',github:'github',visualstudiocode:'visualstudiocode'};
const html=`<!doctype html><html lang=he dir=rtl><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>האפליקציות של אופיר</title>
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="האפליקציות של אופיר">
<link rel="apple-touch-icon" href="https://cdn.simpleicons.org/spotify/white">
<style>*{box-sizing:border-box}body{margin:0;background:#000;color:#fff;font-family:Arial;background-image:repeating-linear-gradient(45deg,#0a0a0a 0 18px,#000 18px 36px);min-height:100vh;padding:18px}
input,button{font-size:22px;padding:14px;border-radius:14px;border:0}button{background:#8b0000;color:#fff}
.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}.app{aspect-ratio:1;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:20px;display:flex;align-items:center;justify-content:center}
.app:active{background:rgba(255,255,255,.18)}img{width:68%;height:68%;object-fit:contain;pointer-events:none}</style></head><body>
<div id=login style="text-align:center;margin-top:80px"><h1>קוד חיבור</h1><input id=code inputmode=numeric><br><br><button onclick=go()>התחבר</button><p id=st></p></div>
<div class=grid id=grid></div>
<script>let ws;const iconMap=${JSON.stringify(iconMap)};
let lock=null;async function wake(){try{if('wakeLock' in navigator){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>setTimeout(wake,500))}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible')wake()});
document.addEventListener('touchstart',wake);document.addEventListener('click',wake);
function icon(a){let k=a.toLowerCase().replace(/[^a-z0-9]/g,'');let s=iconMap[k]||k;let white=['epicgames','roblox','steam','github','tiktok'].includes(s);return 'https://cdn.simpleicons.org/'+s+(white?'/white':'')}
function go(){let code=document.getElementById('code').value;localStorage.code=code;wake();document.getElementById('st').textContent='מתחבר...';
ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host+'/?code='+code+'&role=phone');
ws.onopen=()=>document.getElementById('st').textContent='מחובר, מחכה למחשב';
ws.onmessage=e=>{let apps=JSON.parse(e.data);document.getElementById('login').style.display='none';
document.getElementById('grid').innerHTML=apps.map(a=>'<div class=app data-a="'+a.replace(/"/g,'')+'" onclick="ws.send(this.dataset.a)"><img src="'+icon(a)+'" onerror="this.style.display=\'none\'"></div>').join('')}}
if(localStorage.code)document.getElementById('code').value=localStorage.code;
</script></body></html>`;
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
