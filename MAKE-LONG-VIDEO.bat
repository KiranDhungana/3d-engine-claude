@echo off
REM Long video (minutes, with chapters) from YOUR script. Your words are kept exactly.
cd /d "%~dp0"
if not exist "LONG-SCRIPT.txt" (
  echo Put your script in LONG-SCRIPT.txt first.
  pause
  exit /b 1
)
echo.
set /p NAME=Short name for this video (lowercase-with-dashes, e.g. get-rich-as-a-kid): 
if "%NAME%"=="" (
  echo No name given.
  pause
  exit /b 1
)
cd what-if-studio
python "%~dp0.claude\skills\what-if-animation\scripts\make.py" new %NAME% "%~dp0LONG-SCRIPT.txt" --long
if errorlevel 1 (
  pause
  exit /b 1
)
copy /y "%~dp0LONG-SCRIPT.txt" "src\episodes\%NAME%\my-script.txt" >nul
cd /d "%~dp0"
echo.
echo Starting Claude Code: it writes the shot plan, shows it to you, then a 20 s preview, before the full render.
claude "Use the what-if-animation skill in long-form mode (references/ledger.md) for the video %NAME%. My script is in what-if-studio/src/episodes/%NAME%/episode.json (original in my-script.txt): keep every word exactly as written. A first-draft shot ledger is already there (one shot per sentence, marked draft): review and stage every shot chapter by chapter so each joke and idea lands, then run make.py plan, and show me the scene plan; wait for my OK before the voice."
