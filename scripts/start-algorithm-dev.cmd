@echo off
setlocal
cd /d "%~dp0..\algorithm-service"
python -m uvicorn main:app --host 127.0.0.1 --port 8020
