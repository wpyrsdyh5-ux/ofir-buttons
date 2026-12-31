$code = Read-Host "Connection code"
$site = "wss://ofir-buttons.onrender.com/?code=$code&role=pc"
$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ws.ConnectAsync([Uri]$site,[Threading.CancellationToken]::None).Wait()
Write-Host "Connected. Keep this window open."
$dirs=@("$env:APPDATA\Microsoft\Windows\Start Menu\Programs","$env:ProgramData\Microsoft\Windows\Start Menu\Programs","$env:USERPROFILE\Desktop","$env:PUBLIC\Desktop")
$apps=@{}
foreach($d in $dirs){ if(Test-Path $d){ Get-ChildItem $d -Recurse -Include *.lnk,*.url,*.exe -ErrorAction SilentlyContinue | ForEach-Object { if($_.BaseName -notmatch 'uninstall'){ $apps[$_.BaseName]=$_.FullName } } } }
$names=@($apps.Keys | Sort-Object)
$json=$names | ConvertTo-Json -Compress
$bytes=[Text.Encoding]::UTF8.GetBytes($json)
$ws.SendAsync([ArraySegment[byte]]$bytes,[System.Net.WebSockets.WebSocketMessageType]::Text,$true,[Threading.CancellationToken]::None).Wait()
$buf=New-Object byte[] 4096
while($ws.State -eq 'Open'){
 $res=$ws.ReceiveAsync([ArraySegment[byte]]$buf,[Threading.CancellationToken]::None).Result
 $msg=[Text.Encoding]::UTF8.GetString($buf,0,$res.Count)
 if($apps.ContainsKey($msg)){ Start-Process $apps[$msg] }
}
