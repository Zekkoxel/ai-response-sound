// background.js — Service Worker: دریافت خبر پایان پاسخ و پخش صدا از طریق Offscreen

let offscreenReady = false;

async function ensureOffscreen() {
  if (offscreenReady) return true;
  try {
    const has = await chrome.offscreen.hasDocument().catch(() => false);
    if (has) { offscreenReady = true; return true; }
  } catch (e) {}
  try {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play a sound when the AI response finishes'
    });
    offscreenReady = true;
    return true;
  } catch (e) {
    // اگر قبلاً ساخته شده بود
    if (String(e.message || '').includes('already') || String(e.message || '').includes('Only a single')) {
      offscreenReady = true;
      return true;
    }
    return false;
  }
}

async function playSound() {
  const r = await chrome.storage.local.get(['enabled', 'customSound', 'volume']);
  if (r.enabled === false) return;
  const payload = {
    type: 'PLAY_SOUND',
    customSound: r.customSound || null,
    volume: r.volume !== undefined ? r.volume : 0.8
  };
  const ok = await ensureOffscreen();
  if (ok) {
    try {
      await chrome.runtime.sendMessage(payload);
      return;
    } catch (e) { /* fall through */ }
  }
  // fallback: هیچ‌کاری (content script خودش هم تلاش می‌کند)
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;
  if (msg.type === 'AI_FINISHED') {
    playSound();
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === 'TEST_SOUND') {
    playSound();
    sendResponse({ ok: true });
    return true;
  }
  return false;
});

// وقتی service worker بیدار می‌شود، وضعیت offscreen را ریست کن
chrome.runtime.onStartup.addListener(() => { offscreenReady = false; });
