@echo off
REM Finishes the "Types of People in Class" demo on this PC: Kokoro voices (narrator + Mo) -> timing -> sound -> render.
cd /d "%~dp0what-if-studio"
set SK=%~dp0.claude\skills\what-if-animation\scripts
python "%SK%\make.py" plan class-types || goto :fail
python "%SK%\make.py" voice class-types --plan-ok || goto :fail
python "%SK%\make.py" build class-types --no-sheets || goto :fail
echo.
echo === Rendering (a few minutes) ===
python "%SK%\master.py" class-types || goto :fail
start "" "%~dp0what-if-studio\out\class-types\class-types-final.mp4"
pause
exit /b 0
:fail
echo.
echo Something failed above. If it says Kokoro is not installed, run KOKORO-SETUP.bat first.
pause
exit /b 1
