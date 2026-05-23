$node = "C:\Users\AlexanderAlegria\Downloads\nodejs-portable\node-v24.14.0-win-x64\node.exe"
$next = "C:\Users\AlexanderAlegria\Downloads\ai-study-assistant\node_modules\next\dist\bin\next"
Set-Location "C:\Users\AlexanderAlegria\Downloads\ai-study-assistant"
& $node $next dev --hostname 127.0.0.1 --port 3002
