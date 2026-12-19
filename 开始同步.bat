@echo off
chcp 65001 >nul
title 小画家 同步画纸
cd /d "%~dp0"
node ios\tools\serve.js
pause
