@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv || goto hata
)
.venv\Scripts\python.exe -c "import fastapi,sqlalchemy,jwt,bcrypt,uvicorn,pydantic_settings,multipart" 2>nul
if errorlevel 1 (
  .venv\Scripts\python.exe -m pip install -r sunucu\requirements.txt || goto hata
)
if not exist "istemci\dist\index.html" (
  cd istemci
  call npm ci || goto hata
  call npm run build || goto hata
  cd ..
)
cd sunucu
if not exist ".env" (
  ..\.venv\Scripts\python.exe -c "import secrets,pathlib;pathlib.Path('.env').write_text('SECRET_KEY='+secrets.token_urlsafe(48))" || goto hata
)
..\.venv\Scripts\python.exe -m app.tohum || goto hata
..\.venv\Scripts\python.exe baslat.py
if errorlevel 1 goto hata
exit /b 0
:hata
echo Baslatma basarisiz. README.md dosyasindaki kurulum adimlarini kontrol edin.
pause
exit /b 1
