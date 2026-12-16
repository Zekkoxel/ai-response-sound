// content.js v1.4 — response-end detection + on-page badge (bottom right) for debugging
(() => {
  'use strict';

  const IS_ARENA = /arena\.ai|lmarena\.ai/i.test(location.hostname);
  const SITE = IS_ARENA ? 'Arena' : location.hostname;

  let settings = { enabled: true, debounceMs: 2000, showBadge: true };
  let state = 'idle'; // idle | waiting | generating
  let stopWasPresent = false;
  let lastAssistantText = '';
  let lastChangeTime = Date.now();
  let userSentAt = 0;
  let lastUserCount = 0;
  let lastInputValue = '';
  let cooldownUntil = 0;
  let badgeEl = null;

  // ---------- On-page badge (bottom RIGHT — shows the extension is active) ----------
  const BADGE_STYLES = 'position:fixed;bottom:14px;right:14px;z-index:2147483647;' +
    'color:#f4f4f5;font:600 14px/1.4 Inter,"Segoe UI",Arial,sans-serif;' +
    'padding:9px 16px;border-radius:999px;' +
    'box-shadow:0 4px 16px rgba(0,0,0,.45);pointer-events:none;' +
    'transition:opacity .3s;letter-spacing:.1px;white-space:nowrap;';

  function createBadge() {
    if (document.getElementById('ai-sound-badge')) { badgeEl = document.getElementById('ai-sound-badge'); return; }
    badgeEl = document.createElement('div');
    badgeEl.id = 'ai-sound-badge';
    badgeEl.style.cssText = BADGE_STYLES + 'background:rgba(19,19,21,.94);border:1.5px solid #9c1f32;';
    badgeEl.textContent = '🔔 AI Sound: active';
    document.body.appendChild(badgeEl);
  }
  function setBadge(text, borderColor, bgColor) {
    if (!badgeEl) createBadge();
    if (!settings.showBadge) { badgeEl.style.display = 'none'; return; }
    badgeEl.style.display = 'block';
    badgeEl.textContent = text;
    if (borderColor) badgeEl.style.borderColor = borderColor;
    if (bgColor) badgeEl.style.background = bgColor;
  }

  // ---------- Selectors ----------
  const STOP_SELECTORS = [
    'button[data-testid="stop-button"]',
    'button[data-testid*="stop"]',
    'button[aria-label*="Stop"]',
    'button[aria-label*="stop"]',
    'button[aria-label*="STOP"]',
    'button[aria-label*="Cancel"]',
    'button[aria-label*="cancel"]',
    'button[title*="Stop"]',
    'button[title*="stop"]',
    'button[title*="Cancel"]',
    '[data-testid="stop-button"]',
    'button[aria-label="Stop generating"]',
    'button[aria-label="Stop responding"]'
  ];
  const STOP_TEXTS = ['stop generating','stop responding','stop generation','stop','cancel','توقف','متوقف','لغو','ایست'];
  const SEND_SELECTORS = [
    'button[data-testid="send-button"]',
    'button[aria-label*="Send"]',
    'button[aria-label*="send"]',
    'button[aria-label*="ارسال"]',
    'button[type="submit"]'
  ];
  const ASSISTANT_SELECTORS = [
    '[data-testid*="assistant"]','[data-testid*="message"]','[class*="assistant"]',
    '[data-message-author-role="assistant"]',
    '.font-claude-message','model-response','.model-response',
    '[data-test-id="message-content"]','.ac-textBlock','.ds-markdown','.prose',
    'article','main [class*="message"]'
  ];
  const USER_SELECTORS = [
    '[data-message-author-role="user"]','[data-testid*="user"]','.font-claude-message'
  ];
  // Generating indicators (spinners, thinking states, ...)
  const GENERATING_INDICATORS = [
    '[aria-busy="true"]',
    '[class*="animate-spin"]',
    '[class*="loading"]',
    '[class*="streaming"]',
    '[class*="generating"]',
    '[class*="thinking"]'
  ];

  function loadSettings() {
    try {
      chrome.storage.local.get(['enabled','debounceMs','showBadge'], (r) => {
        if (r.enabled !== undefined) settings.enabled = r.enabled;
        if (r.debounceMs !== undefined) settings.debounceMs = r.debounceMs;
        if (r.showBadge !== undefined) settings.showBadge = r.showBadge;
        updateBadgeForState();
      });
    } catch (e) {}
  }

  function isVisible(el) {
    if (!el) return false;
    if (el.offsetParent !== null) return true;
    try {
      const s = getComputedStyle(el);
      return s.position === 'fixed' && s.display !== 'none' && s.visibility !== 'hidden';
    } catch (e) { return false; }
  }

  function queryVisible(sel) {
    try {
      const els = document.querySelectorAll(sel);
      for (const el of els) if (isVisible(el)) return el;
    } catch (e) {}
    return null;
  }

  function getStopButton() {
    for (const sel of STOP_SELECTORS) {
      const el = queryVisible(sel);
      if (el) return el;
    }
    const buttons = document.querySelectorAll('button');
    for (const b of buttons) {
      if (!isVisible(b)) continue;
      const label = ((b.getAttribute('aria-label')||'')+' '+(b.getAttribute('title')||'')+' '+(b.textContent||'')).toLowerCase().trim();
      if (STOP_TEXTS.some(t => label === t || label.includes(t)) && label.length < 50) return b;
    }
    // Arena: the Stop button replaces Send — if a button in the composer area exists that is
    // not Send and is icon-only, and Stop was seen before, treat it as Stop
    if (IS_ARENA && stopWasPresent) {
      const formBtns = document.querySelectorAll('form button, textarea ~ button, [class*="composer"] button, [class*="input"] button, [class*="prompt"] button');
      for (const b of formBtns) {
        if (!isVisible(b)) continue;
        const label = ((b.getAttribute('aria-label')||'')+' '+(b.textContent||'')).toLowerCase();
        if (!label.includes('send') && !label.includes('ارسال') && (b.textContent||'').trim() === '') return b;
      }
    }
    return null;
  }

  function getSendButton() {
    for (const sel of SEND_SELECTORS) {
      const el = queryVisible(sel);
      if (el) return el;
    }
    return null;
  }

  function hasGeneratingIndicator() {
    for (const sel of GENERATING_INDICATORS) {
      if (queryVisible(sel)) return true;
    }
    return false;
  }

  function getLastAssistantText() {
    for (const sel of ASSISTANT_SELECTORS) {
      try {
        const els = document.querySelectorAll(sel);
        if (els && els.length > 0) {
          const last = els[els.length-1];
          const txt = (last.innerText || last.textContent || '').trim();
          if (txt.length > 0) return txt.slice(0, 8000);
        }
      } catch (e) {}
    }
    const main = document.querySelector('main') || document.body;
    return (main.innerText || '').trim().slice(-8000);
  }

  function countUserMessages() {
    for (const sel of USER_SELECTORS) {
      try {
        const els = document.querySelectorAll(sel);
        if (els && els.length > 0) return els.length;
      } catch (e) {}
    }
    return 0;
  }

  function getInputValue() {
    const ta = document.querySelector('textarea');
    if (ta) return ta.value || '';
    const ce = document.querySelector('[contenteditable="true"]');
    if (ce) return ce.innerText || '';
    return '';
  }

  function onUserSent(source) {
    if (!settings.enabled) return;
    if (Date.now() < cooldownUntil) return;
    if (state === 'generating') return; // already generating, ignore
    state = 'waiting';
    userSentAt = Date.now();
    stopWasPresent = false;
    lastAssistantText = getLastAssistantText();
    lastChangeTime = Date.now();
    console.log('[AI Sound] User message sent ('+(source||'')+') — waiting for response', SITE);
    updateBadgeForState();
  }

  function updateBadgeForState() {
    if (!settings.enabled) { setBadge('🔕 AI Sound: off', '#6c7078', 'rgba(19,19,21,.94)'); return; }
    if (state === 'generating') setBadge('⏹️ AI Sound: generating...', '#c22c44', 'rgba(94,20,32,.96)');
    else if (state === 'waiting') setBadge('⏳ AI Sound: waiting for response...', '#9ba0a8', 'rgba(19,19,21,.94)');
    else setBadge('🔔 AI Sound: active — ready', '#9c1f32', 'rgba(19,19,21,.94)');
  }

  function notifyFinished() {
    if (!settings.enabled) return;
    if (Date.now() < cooldownUntil) return;
    cooldownUntil = Date.now() + 4000;
    console.log('[AI Sound] ✅ Response complete — playing sound', SITE);
    setBadge('✅ AI Sound: response complete!', '#2fbf5b', 'rgba(20,60,32,.96)');
    setTimeout(updateBadgeForState, 3000);
    // If the tab is visible, play directly in the page (more reliable); if hidden, ask background
    if (document.hidden) {
      try { chrome.runtime.sendMessage({ type: 'AI_FINISHED' }, () => { if (chrome.runtime.lastError) playDirect(); }); }
      catch (e) { playDirect(); }
    } else {
      playDirect();
      // Also notify background (for redundancy)
      try { chrome.runtime.sendMessage({ type: 'AI_FINISHED' }, () => {}); } catch (e) {}
    }
  }

  async function playDirect() {
    try {
      const r = await chrome.storage.local.get(['customSound','volume']);
      const vol = r.volume !== undefined ? r.volume : 0.8;
      if (r.customSound) {
        const a = new Audio(r.customSound);
        a.volume = vol;
        await a.play();
        console.log('[AI Sound] Custom sound played');
      } else {
        playChime(vol);
        console.log('[AI Sound] Default chime played');
      }
    } catch (e) {
      console.warn('[AI Sound] Direct playback failed, trying chime:', e);
      try { playChime(0.8); } catch (_) {}
    }
  }

  function playChime(volume) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      [880, 1318.5].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        const t = ctx.currentTime + i * 0.18;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(volume * 0.5, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        o.connect(g).connect(ctx.destination);
        o.start(t); o.stop(t + 0.55);
      });
    } catch (e) { console.warn('[AI Sound] WebAudio error:', e); }
  }

  // ---------- Send detection (multiple methods) ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || t.getAttribute('contenteditable') === 'true' || t.tagName === 'INPUT' || t.closest('[contenteditable="true"]'))) {
        setTimeout(() => onUserSent('Enter'), 300);
      }
    }
  }, true);

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const label = ((btn.getAttribute('aria-label')||'')+' '+(btn.getAttribute('data-testid')||'')+' '+(btn.textContent||'')).toLowerCase();
    // Any click on a button inside the composer/input area counts as send
    const inComposer = btn.closest('form') || btn.closest('[class*="composer"]') || btn.closest('[class*="input"]') || btn.closest('[class*="prompt"]');
    if (label.includes('send') || label.includes('ارسال') || btn.getAttribute('data-testid') === 'send-button' || (inComposer && !label.includes('stop') && !label.includes('cancel'))) {
      setTimeout(() => onUserSent('click'), 300);
    }
  }, true);

  document.addEventListener('submit', () => setTimeout(() => onUserSent('submit'), 300), true);

  // ---------- Check loop ----------
  function tick() {
    if (!settings.enabled) { state = 'idle'; updateBadgeForState(); return; }

    const now = Date.now();
    const stopBtn = getStopButton();
    const stopPresent = !!stopBtn;
    const sendBtn = getSendButton();
    const sendPresent = !!sendBtn;
    const generatingIndicator = hasGeneratingIndicator();
    const assistantText = getLastAssistantText();
    const userCount = countUserMessages();
    const inputVal = getInputValue();

    // Detect send from the input becoming empty (after being non-empty)
    if (lastInputValue && lastInputValue.trim().length > 0 && inputVal.trim().length === 0 && state === 'idle') {
      onUserSent('input-empty');
    }
    lastInputValue = inputVal;

    if (userCount > lastUserCount && lastUserCount !== 0) onUserSent('user-count');
    lastUserCount = userCount;

    if (stopPresent || generatingIndicator) {
      if (!stopWasPresent) console.log('[AI Sound] Generating...', SITE, { stop: stopPresent, indicator: generatingIndicator });
      stopWasPresent = true;
      if (state !== 'generating') { state = 'generating'; updateBadgeForState(); }
      if (assistantText !== lastAssistantText) lastAssistantText = assistantText;
      lastChangeTime = now;
      return;
    }

    if (state === 'generating') {
      if (assistantText !== lastAssistantText) {
        lastAssistantText = assistantText;
        lastChangeTime = now;
      } else if (now - lastChangeTime >= settings.debounceMs) {
        // On Arena: if Send hasn't returned yet, wait a bit longer
        if (IS_ARENA && !sendPresent && now - lastChangeTime < settings.debounceMs + 2000) return;
        state = 'idle';
        stopWasPresent = false;
        notifyFinished();
        updateBadgeForState();
      }
    } else if (state === 'waiting') {
      if (assistantText !== lastAssistantText && assistantText.length > 0) {
        state = 'generating';
        lastAssistantText = assistantText;
        lastChangeTime = now;
        updateBadgeForState();
      } else if (now - userSentAt > 60000) {
        state = 'idle';
        updateBadgeForState();
      }
    } else if (state === 'idle') {
      // Auto mode: if a message was sent without us noticing, Stop would appear
      // (handled at the top of this function). If Stop is absent but text is still
      // changing and Send is missing, it means generation is in progress:
      if (!sendPresent && assistantText !== lastAssistantText && assistantText.length > 0 && userSentAt && now - userSentAt < 120000) {
        state = 'generating';
        lastAssistantText = assistantText;
        lastChangeTime = now;
        updateBadgeForState();
      }
    }
  }

  const observer = new MutationObserver(() => {});
  try { observer.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}

  loadSettings();
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local') {
        if (changes.enabled) settings.enabled = changes.enabled.newValue;
        if (changes.debounceMs) settings.debounceMs = changes.debounceMs.newValue;
        if (changes.showBadge) settings.showBadge = changes.showBadge.newValue;
        updateBadgeForState();
      }
    });
  } catch (e) {}

  createBadge();
  lastAssistantText = getLastAssistantText();
  lastUserCount = countUserMessages();
  lastInputValue = getInputValue();
  console.log('[AI Sound] ✅ Extension activated on:', SITE, IS_ARENA ? '(Arena mode)' : '', '— if you see this message, the extension is running on this page');
  updateBadgeForState();
  setInterval(tick, 500);
})();
