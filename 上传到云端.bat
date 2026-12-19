@echo off
chcp 65001 >nul
title 小画家 上传到云端
cd /d "%~dp0"
node ios\tools\upload.js
pause
