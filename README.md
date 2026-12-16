# 🔔 AI Response Sound

**A Chrome extension that plays a sound the moment the AI finishes answering — so you never have to stare at the screen.**

![AI Response Sound](assets/screenshot-1.png)

## What it does

Ask the AI your question, switch to another tab, and go do something else. When the answer is ready, you'll hear a sound — a default chime, or any sound file you choose.

## Works on Arena + 12 more AI sites

- ★ **Arena** (arena.ai / lmarena.ai) — primary focus
- ChatGPT
- Claude
- Gemini
- Copilot
- DeepSeek
- Grok
- Perplexity
- Meta AI
- You.com
- Qwen
- Kimi
- Doubao

## Screenshots

### Arena — live badge in the bottom-right corner
![Arena badge](assets/screenshot-2.png)

### Every step, visible on the page
![Badge states](assets/screenshot-3.png)

### Make it yours
![Settings](assets/screenshot-4.png)

## Features

- 🔔 **Real end detection** — not a dumb timer. Waits for the Stop button to disappear, the Send button to return, and the answer text to stop changing
- 🎵 **Custom sound** — drop in any short mp3 / wav / ogg file (up to 2 MB), or keep the default "ding" chime
- 🔊 **Volume control** — from a whisper to a full ring
- ⏱️ **End detection delay** — 1, 2, 3 or 5 seconds
- 🌙 **Background tabs** — the sound plays even when you're in another tab
- 🏷️ **Live on-page badge** — bottom-right of the page, shows exactly what's happening
- ▶️ **Test button** — hear the sound any time
- 💤 **One-click on/off switch**

## The badge states

| Badge | Meaning |
| --- | --- |
| 🔔 AI Sound: active — ready | Extension is running on this page |
| ⏳ AI Sound: waiting for response... | You sent a message — waiting for the AI |
| ⏹️ AI Sound: generating... | The AI is still writing |
| ✅ AI Sound: response complete! | Response finished — the sound plays |

## Install (from GitHub)

1. Click the green **Code** button → **Download ZIP**
2. Extract the downloaded folder
3. Open `chrome://extensions` in Chrome
4. Turn on **Developer mode** (top-right toggle)
5. Click **Load unpacked** and select the extracted folder — the one that contains `manifest.json`
6. Refresh any open AI chat tab — you're all set!

## How it works

1. You send a message → the extension switches to **waiting**
2. The AI starts answering (Stop button appears, spinners, streaming text) → **generating**
3. The Stop button disappears, the Send button returns, and the text stops changing for the chosen delay (default 2 s) → **complete** → the sound plays

Everything runs locally in your browser. The extension never sends anything anywhere.

## Settings

| Setting | What it does |
| --- | --- |
| Status switch | Turn the extension on or off |
| Custom Sound | Drag & drop or choose a sound file (mp3 / wav / ogg, max 2 MB) |
| Volume | 0–100% |
| End Detection Delay | How long the answer must stay unchanged before the sound plays |
| Test Sound | Plays the sound immediately |
| On-page badge | Shows / hides the debug badge (bottom-right) |

## Project structure

```
├── manifest.json      # Chrome MV3 manifest
├── content.js         # Detection engine (runs on AI chat pages)
├── background.js      # Service worker — coordinates sound playback
├── offscreen.html/js  # Offscreen audio playback (for background tabs)
├── popup.html/css/js  # Settings popup
├── icons/             # Extension icons (16 / 48 / 128)
├── fonts/             # Bundled Inter font (offline-ready)
├── assets/            # Screenshots for this README
├── README.md
├── PRIVACY.md         # Privacy policy
└── LICENSE            # MIT
```

## Console logs

Open DevTools (F12) on any supported site — all logs are prefixed with `[AI Sound]` and show the detection state in real time.

## Credits

- **Author & designer:** Yasin Gharaje ([Zekkoxel](https://github.com/Zekkoxel))
- **Co-created with:** Arena.ai Agent Mode

## License

[MIT](LICENSE) — free to use, modify and share.
