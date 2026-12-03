@echo off
REM Finishes the "pause" episode on this PC: real Gemini voice -> timing -> sound -> render -> master.
cd /d "%~dp0what-if-studio"
set SK=%~dp0.claude\skills\what-if-animation\scripts
echo.
echo === 1/4  Voice (Gemini TTS + Whisper word timings) ===
python "%SK%\voice.py" pause || goto :fail
echo.
echo === 2/4  Shot timing on the real voice ===
python "%SK%\plan.py" pause || goto :fail
echo.
echo === 3/4  Sound (local files) ===
python "%SK%\sfx.py" pause || goto :fail
echo.
echo === 4/4  Render and master (a few minutes) ===
python "%SK%\master.py" pause || goto :fail
echo.
echo Done! Opening out\pause\pause-final.mp4
start "" "%~dp0what-if-studio\out\pause\pause-final.mp4"
pause
exit /b 0
:fail
echo.
echo Something failed above. Copy the error and ask Claude.
pause
exit /b 1
