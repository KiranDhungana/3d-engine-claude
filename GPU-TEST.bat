@echo off
REM Tests whether rendering on your graphics card is faster with the same picture, and switches it on only if so.
cd /d "%~dp0what-if-studio"
python "%~dp0.claude\skills\what-if-animation\scripts\gputest.py"
echo.
pause
