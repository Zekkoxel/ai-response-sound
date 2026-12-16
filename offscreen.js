// offscreen.js — پخش صدا (صدای دلخواه یا زنگ پیش‌فرض)

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'PLAY_SOUND') return;
  const volume = msg.volume !== undefined ? msg.volume : 0.8;
  if (msg.customSound) {
    try {
      const a = new Audio(msg.customSound);
      a.volume = volume;
      a.play().catch(() => playChime(volume));
    } catch (e) {
      playChime(volume);
    }
  } else {
    playChime(volume);
  }
});

function playChime(volume) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [880, 1318.5];
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume * 0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
  } catch (e) {}
}
