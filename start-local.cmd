@echo off
setlocal
cd /d "%~dp0"
where python.exe >nul 2>nul && python -c "import http.server" >nul 2>nul && (python -B scripts\preview.py & goto end)
where py.exe >nul 2>nul && (py -3 -B scripts\preview.py & goto end)
where node.exe >nul 2>nul && (node scripts\preview.cjs & goto end)
echo Install Python 3 or Node.js to run this preview.
:end
pause
