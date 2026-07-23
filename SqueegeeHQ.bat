@echo off
cd /d "%~dp0"
echo Starting SqueegeeHQ...
start "" http://localhost:5173
npm run dev
