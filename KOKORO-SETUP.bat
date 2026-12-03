@echo off
REM One-time setup for Kokoro, the free local voice. Then plays nothing itself: listen to out\voices\all-voices.wav.
cd /d "%~dp0what-if-studio"
echo.
echo === 1/3  Kokoro (free, local text-to-speech) ===
python -m pip install --upgrade "kokoro>=0.9.4" soundfile
if errorlevel 1 (
  echo Kokoro failed to install. Kokoro needs Python 3.10 to 3.12: check with  python --version
  pause
  exit /b 1
)
echo.
echo === 2/3  eSpeak NG (lets Kokoro pronounce rare words and names) ===
winget install -e --id eSpeak-NG.eSpeak-NG --accept-source-agreements --accept-package-agreements
if errorlevel 1 echo Could not install eSpeak NG automatically. Optional but recommended: get the .msi from https://github.com/espeak-ng/espeak-ng/releases
echo.
echo === 3/3  Voice samples (the first run downloads the voice model, about 330 MB) ===
python "%~dp0.claude\skills\what-if-animation\scripts\voices.py"
echo.
echo Done. Voices are set in what-if-studio\voice.json ("engine": "kokoro"). To go back to Gemini, set "engine": "gemini".
pause
