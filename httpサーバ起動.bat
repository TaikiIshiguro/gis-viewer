@echo off
cd /d "%~dp0"

rem HTTPサーバーを別プロセスで起動
start "" /min python -m http.server 8000

rem サーバー起動を少し待つ
timeout /t 1 /nobreak > nul

rem 既定ブラウザでWebページを開く
start "" "http://localhost:8000/"