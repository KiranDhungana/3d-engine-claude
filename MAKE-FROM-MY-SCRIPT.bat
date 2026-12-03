@echo off
REM Your script -> a What If video. Your words are kept exactly.
cd /d "%~dp0"
if not exist "MY-SCRIPT.txt" (
  echo Put your script in MY-SCRIPT.txt first.
  pause
  exit /b 1
)
echo.
set /p NAME=Short name for this episode (lowercase-with-dashes, e.g. skip-anything): 
if "%NAME%"=="" (
  echo No name given.
  pause
  exit /b 1
)
cd what-if-studio
python "%~dp0.claude\skills\what-if-animation\scripts\fromscript.py" %NAME% "%~dp0MY-SCRIPT.txt"
if errorlevel 1 (
  pause
  exit /b 1
)
copy /y "%~dp0MY-SCRIPT.txt" "src\episodes\%NAME%\my-script.txt" >nul
cd /d "%~dp0"
echo.
echo Starting Claude Code. It will show you the scene plan first, then a preview, before the full render.
claude "Use the what-if-animation skill in Script mode for the episode %NAME%. My script is in what-if-studio/src/episodes/%NAME%/episode.json (original in my-script.txt): keep every word exactly as written. Show me the scene plan first and wait for my OK."
