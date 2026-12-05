@echo off
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Invoke-WebRequest -UseBasicParsing -Method POST http://localhost:5174/api/local-app/quit | Out-Null; Write-Host 'Trivia Remote stopped.' } catch { Write-Host 'Trivia Remote does not appear to be running.' }"
pause
