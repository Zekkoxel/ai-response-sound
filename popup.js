// popup.js — extension settings (English UI)

const $ = (id) => document.getElementById(id);
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

function updateStatus() {
  const on = $('enabled').checked;
  const el = $('statusText');
  if (el) el.textContent = on ? 'Active — listening for response end' : 'Disabled — no sound will play';
  const dot = document.querySelector('.pulse-dot');
  if (dot) dot.style.background = on ? '#2fbf5b' : '#6c7078';
}

async function load() {
  const r = await chrome.storage.local.get(['enabled', 'customSound', 'customSoundName', 'volume', 'debounceMs', 'showBadge']);
  $('enabled').checked = r.enabled !== false;
  $('volume').value = r.volume !== undefined ? Math.round(r.volume * 100) : 80;
  $('volumeVal').textContent = $('volume').value + '%';
  $('debounce').value = String(r.debounceMs || 2000);
  if ($('showBadge')) $('showBadge').checked = r.showBadge !== false;
  if (r.customSound) {
    $('fileInfo').style.display = 'flex';
    $('fileName').textContent = r.customSoundName || 'Custom sound';
  }
  updateStatus();
}

$('enabled').addEventListener('change', (e) => {
  chrome.storage.local.set({ enabled: e.target.checked });
  updateStatus();
});

$('volume').addEventListener('input', (e) => {
  $('volumeVal').textContent = e.target.value + '%';
  chrome.storage.local.set({ volume: e.target.value / 100 });
});

$('debounce').addEventListener('change', (e) => {
  chrome.storage.local.set({ debounceMs: parseInt(e.target.value, 10) });
});

function handleFile(file) {
  $('fileError').style.display = 'none';
  if (!file) return;
  if (file.size > MAX_SIZE) {
    $('fileError').textContent = '⚠️ File is larger than 2 MB. Please choose a shorter sound.';
    $('fileError').style.display = 'block';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    chrome.storage.local.set(
      { customSound: reader.result, customSoundName: file.name },
      () => {
        $('fileInfo').style.display = 'flex';
        $('fileName').textContent = file.name;
        const a = new Audio(reader.result);
        a.play().catch(() => {});
      }
    );
  };
  reader.readAsDataURL(file);
}

$('fileInput').addEventListener('change', (e) => handleFile(e.target.files[0]));

// Drag & drop on dropzone
const dz = $('dropzone');
if (dz) {
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, (e) => {
    e.preventDefault();
    dz.style.borderColor = '#c22c44';
    dz.style.background = 'rgba(156,31,50,.22)';
  }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, (e) => {
    e.preventDefault();
    dz.style.borderColor = '';
    dz.style.background = '';
  }));
  dz.addEventListener('drop', (e) => {
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleFile(f);
  });
}

$('removeFile').addEventListener('click', () => {
  chrome.storage.local.remove(['customSound', 'customSoundName'], () => {
    $('fileInfo').style.display = 'none';
    $('fileInput').value = '';
  });
});

if ($('showBadge')) {
  $('showBadge').addEventListener('change', (e) => {
    chrome.storage.local.set({ showBadge: e.target.checked });
  });
}

function playChimeLocal(volume) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [880, 1318.5].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume * 0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.55);
    });
  } catch (e) {}
}

$('testBtn').addEventListener('click', async () => {
  const r = await chrome.storage.local.get(['customSound', 'volume']);
  const vol = r.volume !== undefined ? r.volume : 0.8;
  // Play directly in the popup first (most reliable way to test)
  if (r.customSound) {
    new Audio(r.customSound).play().catch(() => playChimeLocal(vol));
  } else {
    playChimeLocal(vol);
  }
  // Also notify background
  chrome.runtime.sendMessage({ type: 'TEST_SOUND' }, () => {});
});

load();
