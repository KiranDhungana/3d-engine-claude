What If animation - D:\what-if-animation

1. Double-click SETUP.bat  (one time: installs Node, FFmpeg, Python, Whisper, Claude Code, studio packages; uses your GEMINI_API_KEY)
2. Double-click PREVIEW-EXAMPLES.bat to check the two example episodes (Rewind, CopyPaste) play.
3. Double-click START.bat and type:  Make a What If episode: what if you never had to sleep?
   OR use your own script: write it in MY-SCRIPT.txt, then double-click MAKE-FROM-MY-SCRIPT.bat.
   You approve the scene plan, then a short preview, before the full video is rendered.

Finished episodes land in what-if-studio\out\<name>\<name>-final.mp4

Folder layout
  .claude\skills\what-if-animation   the skill (Claude Code finds it because you start in this folder)
  what-if-studio                     the Remotion project that renders the videos
  .opencode\commands\what-if.md      /what-if command if you ever use OpenCode instead

Voice & sound (changed from the original ElevenLabs setup)
  Voice:  Google Gemini TTS (gemini-3.8-flash-lite-tts, voice "Bodi") using your GEMINI_API_KEY.
          Word timings come from Whisper on your PC. Change the voice per episode in episode.json:
          "voice": {"name": "Bodi", "style": "Read like an excited YouTube narrator, brisk pace:"}
  Sound:  free, local files only - the skill's starter clips + D:\stickman-studio\templates\sfx-lib and \music
          (folders listed in what-if-studio\library\sources.json). Add more folders there anytime.
  The original ElevenLabs scripts are kept in .claude\skills\what-if-animation\elevenlabs-original

Long videos (minutes, with chapters) from your own script
  1. Write it in LONG-SCRIPT.txt ("## Chapter title" lines start chapters; your words are kept exactly).
  2. Double-click MAKE-LONG-VIDEO.bat. Claude plans one line per shot, shows you the scene plan (approve it),
     records the voice, builds and checks it (contact sheets per minute), shows a 20 s preview (approve it),
     then renders the full video to what-if-studio\out\<name>\<name>-final.mp4.
  How it works: .claude\skills\what-if-animation\references\ledger.md

Faster rendering (optional, once)
  Double-click GPU-TEST.bat. It renders a 5-second clip normally and on your graphics card, times both and compares
  the pictures. GPU rendering is switched on (what-if-studio\render.json) only if it is faster AND looks the same;
  previews, final renders and QA stills then use it automatically. Delete render.json to switch it off again.

Free local voice: Kokoro (now the default)
  1. Double-click KOKORO-SETUP.bat once: installs Kokoro, then reads a test sentence in 11 voices to
     what-if-studio\outoicesll-voices.wav so you can choose.
  2. Pick voices in what-if-studiooice.json: "narrator" reads normal lines; "cast" gives each character a voice.
  3. In a script, "[mo] Can I copy your homework?" is spoken in Mo's voice. Untagged lines use the narrator.
  Back to Gemini any time: set "engine": "gemini" in voice.json (or per episode in episode.json "voice").
