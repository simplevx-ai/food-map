@echo off
rem Food map - open on this PC (http://localhost:8796)
cd /d "%~dp0"
start "" http://localhost:8796/
python -m http.server 8796 --bind 127.0.0.1
