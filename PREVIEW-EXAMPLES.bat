@echo off
cd /d "%~dp0what-if-studio"
echo Opening Remotion Studio - pick Rewind or CopyPaste to preview the examples.
npx remotion studio src/index.ts
