const http = require("http");
const { WebSocketServer } = require("ws");

// Rooms by connection code: { pc, phone, apps }.
// "apps" is the last apps list (raw JSON string) sent by the PC,
// so a phone that joins later receives it immediately.
const rooms = {};

const html = `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>האפליקציות של אופיר</title>
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="אופיר">
<meta name="theme-color" content="#000000">
<link rel="apple-touch-icon" href="https://cdn.simpleicons.org/spotify/white">
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body { margin: 0; background: #000; color: #fff; font-family: Arial, sans-serif; min-height: 100vh; padding: 18px; }
  #login { text-align: center; margin-top: 80px; }
  #login h1 { font-size: 28px; margin: 0 0 18px; }
  input, button { font-size: 22px; padding: 14px; border-radius: 14px; border: 0; }
  input { width: 180px; text-align: center; }
  #connect { background: #8b0000; color: #fff; cursor: pointer; }
  #status { color: #aaa; min-height: 24px; }
  .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
  .app { aspect-ratio: 1; background: #0d0d0d; border: 1px solid #1c1c1c; border-radius: 20px; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
  .app:active { background: #222; }
  .app img { width: 68%; height: 68%; object-fit: contain; pointer-events: none; }
  .app .letter { font-size: 34px; font-weight: bold; color: #fff; pointer-events: none; }
</style>
</head>
<body>
<div id="login">
  <h1>קוד חיבור</h1>
  <input id="code" inputmode="numeric" autocomplete="off">
  <button id="connect" type="button">חבר</button>
  <p id="status"></p>
</div>
<div class="grid" id="grid"></div>
<script>
var ws = null;
var code = "";
var reconnectTimer = null;
var wakeLock = null;

// Known apps -> Simple Icons slug.
var iconMap = {
  spotify: "spotify", steam: "steam", discord: "discord", roblox: "roblox",
  telegram: "telegram", whatsapp: "whatsapp", youtube: "youtube", brave: "brave",
  chrome: "googlechrome", googlechrome: "googlechrome",
  edge: "microsoftedge", microsoftedge: "microsoftedge",
  obs: "obsstudio", obsstudio: "obsstudio",
  twitch: "twitch", epic: "epicgames", epicgames: "epicgames",
  minecraft: "minecraft", fortnite: "fortnite", valorant: "valorant",
  instagram: "instagram", tiktok: "tiktok", facebook: "facebook",
  netflix: "netflix", zoom: "zoom", firefox: "firefox", opera: "opera",
  notion: "notion", github: "github", steelseries: "steelseries",
  riot: "riotgames", riotgames: "riotgames",
  leagueoflegends: "leagueoflegends", lol: "leagueoflegends",
  counterstrike: "counterstrike", counterstrike2: "counterstrike", cs2: "counterstrike",
  dota2: "dota2", apex: "apexlegends", apexlegends: "apexlegends",
  snapchat: "snapchat", x: "x", twitter: "x",
  reddit: "reddit", pinterest: "pinterest", linkedin: "linkedin",
  gmail: "gmail", googledrive: "googledrive", drive: "googledrive",
  teams: "microsoftteams", microsoftteams: "microsoftteams",
  outlook: "outlook", microsoftoutlook: "outlook",
  vscode: "visualstudiocode", visualstudiocode: "visualstudiocode"
};

function keyOf(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function makeIcon(name) {
  var key = keyOf(name);
  var slug = iconMap[key];
  var img = document.createElement("img");
  img.alt = name;
  img.dataset.stage = slug ? "simpleicons" : "iconhorse";
  img.src = slug
    ? "https://cdn.simpleicons.org/" + slug + "/white"
    : "https://icon.horse/icon/" + key + ".com";
  img.onerror = function () {
    if (img.dataset.stage === "simpleicons" && key) {
      img.dataset.stage = "iconhorse";
      img.src = "https://icon.horse/icon/" + key + ".com";
    } else {
      var letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = String(name).trim().charAt(0).toUpperCase() || "?";
      if (img.parentNode) img.parentNode.replaceChild(letter, img);
    }
  };
  return img;
}

function renderApps(apps) {
  var grid = document.getElementById("grid");
  grid.innerHTML = "";
  document.getElementById("login").style.display = "none";
  apps.forEach(function (item) {
    var name = typeof item === "string" ? item : (item && (item.name || item.title)) || String(item);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "app";
    btn.title = name;
    btn.setAttribute("aria-label", name);
    btn.appendChild(makeIcon(name));
    btn.addEventListener("click", function () {
      requestWakeLock();
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(name);
    });
    grid.appendChild(btn);
  });
}

function requestWakeLock() {
  if (!("wakeLock" in navigator)) return;
  if (wakeLock && !wakeLock.released) return;
  navigator.wakeLock.request("screen").then(function (lock) {
    wakeLock = lock;
    lock.addEventListener("release", function () { wakeLock = null; });
  }).catch(function () {});
}
document.addEventListener("click", requestWakeLock);
document.addEventListener("touchstart", requestWakeLock);
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "visible") requestWakeLock();
});

function connect() {
  if (!code) return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  var proto = location.protocol === "https:" ? "wss://" : "ws://";
  var socket = new WebSocket(proto + location.host + "/?code=" + encodeURIComponent(code) + "&role=phone");
  ws = socket;
  socket.onopen = function () {
    document.getElementById("status").textContent = "מחובר, מחכה למחשב";
  };
  socket.onmessage = function (event) {
    var apps;
    try { apps = JSON.parse(event.data); } catch (e) { return; }
    if (apps && !Array.isArray(apps) && Array.isArray(apps.apps)) apps = apps.apps;
    if (Array.isArray(apps)) renderApps(apps);
  };
  socket.onclose = function () {
    if (ws === socket) ws = null;
    document.getElementById("status").textContent = "מתחבר מחדש...";
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 2000);
  };
  socket.onerror = function () {
    try { socket.close(); } catch (e) {}
  };
}

document.getElementById("connect").addEventListener("click", function () {
  code = document.getElementById("code").value.trim();
  if (!code) return;
  localStorage.code = code;
  requestWakeLock();
  document.getElementById("status").textContent = "מתחבר...";
  clearTimeout(reconnectTimer);
  if (ws) {
    var old = ws;
    ws = null;
    old.onclose = null;
    try { old.close(); } catch (e) {}
  }
  connect();
});
if (localStorage.code) document.getElementById("code").value = localStorage.code;
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname === "/" || pathname === "/v2") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } else {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});

const wss = new WebSocketServer({ server });

function sendTo(socket, data) {
  if (socket && socket.readyState === socket.OPEN) socket.send(data);
}

wss.on("connection", (ws, req) => {
  const url = new URL(req.url, "http://localhost");
  const code = url.searchParams.get("code");
  const role = url.searchParams.get("role");
  if (!code || (role !== "pc" && role !== "phone")) {
    ws.close();
    return;
  }

  const room = rooms[code] || (rooms[code] = {});
  room[role] = ws;

  // A phone joining after the PC already sent its apps gets them at once.
  if (role === "phone" && room.apps) sendTo(ws, room.apps);

  ws.on("message", (message) => {
    const data = message.toString();
    if (role === "pc") {
      room.apps = data;
      sendTo(room.phone, data);
    } else {
      sendTo(room.pc, data);
    }
  });

  ws.on("close", () => {
    if (room[role] === ws) delete room[role];
  });
});

server.listen(process.env.PORT || 3000);
