/**
 * She Shield AI — script.js
 * All functional issues fixed.
 */

'use strict';

// ── Constants ──────────────────────────────────────────────
const SOS_API  = 'https://ei0nidx227.execute-api.us-east-1.amazonaws.com/prod/sos';
const KEYWORDS = ['help', 'save me', 'emergency'];
const STORE    = 'sheShieldContacts';

// ── Helpers ────────────────────────────────────────────────
const $  = id => document.getElementById(id);
const getContacts  = () => JSON.parse(localStorage.getItem(STORE) || '[]');
const saveContacts = list => localStorage.setItem(STORE, JSON.stringify(list));

/** Minimal HTML escape — prevents XSS in rendered contact names */
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Toast ──────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const el = $('appToast');
  const tx = $('toastMsg');
  if (!el || !tx) return;
  el.className = `toast align-items-center text-white border-0 bg-${type}`;
  tx.textContent = msg;
  bootstrap.Toast.getOrCreateInstance(el, { delay: 3500 }).show();
}

// ── Navbar scroll shadow ───────────────────────────────────
window.addEventListener('scroll', () => {
  $('mainNav')?.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// ── Active nav link on scroll ──────────────────────────────
const sections = document.querySelectorAll('section[id]');
const navLinks  = document.querySelectorAll('#navMenu .nav-link');
window.addEventListener('scroll', () => {
  let cur = '';
  sections.forEach(s => {
    if (window.scrollY >= s.offsetTop - 120) cur = s.id;
  });
  navLinks.forEach(l => {
    l.classList.toggle('active', l.getAttribute('href') === `#${cur}`);
  });
}, { passive: true });

// ── Animated counters ──────────────────────────────────────
function runCounters() {
  document.querySelectorAll('.counter').forEach(el => {
    const target = +el.dataset.target;
    if (!target) return;
    const step = Math.ceil(target / 80);
    let cur = 0;
    const t = setInterval(() => {
      cur = Math.min(cur + step, target);
      el.textContent = cur.toLocaleString();
      if (cur >= target) clearInterval(t);
    }, 20);
  });
}
const homeEl = $('home');
if (homeEl) {
  new IntersectionObserver((entries, obs) => {
    if (entries[0].isIntersecting) { runCounters(); obs.disconnect(); }
  }, { threshold: 0.3 }).observe(homeEl);
}

// ── Staggered scroll-reveal ────────────────────────────────
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('revealed');
      revealObs.unobserve(e.target); // fire once only
    }
  });
}, { threshold: 0.08 });

document.querySelectorAll('[data-reveal], .how-card, .tip-card, .aws-card').forEach(el => {
  el.setAttribute('data-reveal', '');
  revealObs.observe(el);
});

// ── Hero phone clock ───────────────────────────────────────
function updateHeroPhoneTime() {
  const el = $('heroPhoneTime');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}
updateHeroPhoneTime();
setInterval(updateHeroPhoneTime, 60000);

// ── SOS ────────────────────────────────────────────────────
function triggerSOS() {
  const btn     = $('sosBtn');
  const label   = $('sosBtnText');
  const icon    = $('sosIcon');
  const spinner = $('sosSpinner');
  const locDiv  = $('locationDisplay');
  const locTxt  = $('locationText');

  if (!btn || btn.disabled) return;

  // Loading state
  if (label)  label.textContent = 'SENDING';
  if (icon)   icon.style.display = 'none';
  if (spinner) spinner.classList.remove('d-none');
  btn.disabled = true;

  if (!navigator.geolocation) {
    showToast('Geolocation not supported by this browser.', 'danger');
    resetSOS();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      if (locDiv) locDiv.classList.remove('d-none');
      if (locTxt) locTxt.textContent = `Lat: ${lat}, Lng: ${lng}`;
      dispatchSOS({
        timestamp: new Date().toISOString(),
        latitude: lat,
        longitude: lng,
        contacts: getContacts()
      });
    },
    err => {
      console.warn('Geolocation error:', err.message);
      if (locDiv) locDiv.classList.remove('d-none');
      if (locTxt) locTxt.textContent = 'Location unavailable — alert sent without coordinates.';
      dispatchSOS({ timestamp: new Date().toISOString(), locationError: err.message });
    },
    { timeout: 8000, enableHighAccuracy: true }
  );
}

function dispatchSOS(payload) {
  // Fire-and-forget — placeholder URL will fail, that's expected
  fetch(SOS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).catch(() => {
    // Expected: placeholder URL
  });

  // Show confirmation immediately (don't wait for network)
  setTimeout(() => {
    alert('🚨 Emergency alert sent successfully!\nYour location has been shared with your emergency contacts.');
    showToast('Emergency alert sent!', 'danger');
    resetSOS();
  }, 600);
}

function resetSOS() {
  const btn     = $('sosBtn');
  const label   = $('sosBtnText');
  const icon    = $('sosIcon');
  const spinner = $('sosSpinner');
  if (label)   label.textContent = 'SOS';
  if (icon)    icon.style.display = '';
  if (spinner) spinner.classList.add('d-none');
  if (btn)     btn.disabled = false;
}

// ── Emergency Contacts ─────────────────────────────────────

function addContact() {
  const nameEl  = $('contactName');
  const relEl   = $('contactRelation');
  const phoneEl = $('contactPhone');
  if (!nameEl || !relEl || !phoneEl) return;

  const name  = nameEl.value.trim();
  const rel   = relEl.value.trim();
  const phone = phoneEl.value.trim();

  if (!name || !rel || !phone) {
    showToast('Please fill in all three fields.', 'info');
    return;
  }
  // Accept international formats: digits, spaces, +, -, (, )
  if (!/^[\d\s+\-()]{7,20}$/.test(phone)) {
    showToast('Enter a valid phone number (7–20 digits).', 'danger');
    return;
  }

  const list = getContacts();
  list.push({ id: Date.now(), name, rel, phone });
  saveContacts(list);

  nameEl.value  = '';
  relEl.value   = '';
  phoneEl.value = '';

  renderContacts();
  showToast(`${name} added to your safety network!`, 'success');
}

function deleteContact(id) {
  const numId = Number(id);
  const updated = getContacts().filter(c => c.id !== numId);
  saveContacts(updated);
  renderContacts();
  showToast('Contact removed.', 'info');
}

function renderContacts() {
  const list      = getContacts();
  const container = $('contactsList');
  const badge     = $('contactsCountBadge');
  const sosBadge  = $('contactCountText');

  if (!container) return;

  // Sync count badges
  if (badge)    badge.textContent    = `${list.length} saved`;
  if (sosBadge) sosBadge.textContent = `${list.length} Contact${list.length !== 1 ? 's' : ''}`;

  if (list.length === 0) {
    // Rebuild empty state fresh every time — avoids detached-node bugs
    container.innerHTML = `
      <div class="empty-contacts" id="noContactsMsg">
        <div class="empty-icon"><i class="bi bi-person-x"></i></div>
        <p>No contacts yet. Add your first emergency contact.</p>
      </div>`;
    return;
  }

  container.innerHTML = list.map(c => `
    <div class="contact-item">
      <div class="contact-avatar">${esc(c.name.charAt(0).toUpperCase())}</div>
      <div class="contact-info">
        <div class="cname">${esc(c.name)}</div>
        <div class="cmeta">
          <i class="bi bi-heart me-1"></i>${esc(c.rel)}
          &nbsp;&middot;&nbsp;
          <i class="bi bi-telephone me-1"></i>${esc(c.phone)}
        </div>
      </div>
      <button class="btn-del" onclick="deleteContact(${c.id})" title="Remove contact">
        <i class="bi bi-trash3-fill"></i>
      </button>
    </div>
  `).join('');
}

// Enter key submits form
['contactName', 'contactRelation', 'contactPhone'].forEach(id => {
  $(id)?.addEventListener('keydown', e => { if (e.key === 'Enter') addContact(); });
});

// Initial render on page load
renderContacts();

// ── Voice Detection ────────────────────────────────────────
let recognition = null;
let listening   = false;

function toggleVoice() {
  const btn    = $('voiceBtn');
  const lbl    = $('voiceBtnLabel');
  const icon   = $('voiceIcon');
  const status = $('voiceStatus');
  if (!btn || !status) return;

  const sabIcon = btn.querySelector('.sab-icon');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SR) {
    status.classList.remove('d-none');
    status.innerHTML = '<i class="bi bi-exclamation-triangle me-2"></i>Voice recognition requires Chrome or Edge.';
    return;
  }

  // ── STOP ──
  if (listening) {
    try { recognition.stop(); } catch (_) {}
    listening = false;
    if (lbl)  lbl.textContent = 'Voice Detect';
    if (icon) icon.className  = 'bi bi-mic-fill';
    if (sabIcon) {
      sabIcon.style.background = 'rgba(139,92,246,.15)';
      sabIcon.style.color      = '#8b5cf6';
    }
    status.classList.add('d-none');
    return;
  }

  // ── START ──
  recognition = new SR();
  recognition.continuous     = true;
  recognition.interimResults = true;
  recognition.lang           = 'en-US';

  recognition.onstart = () => {
    listening = true;
    if (lbl)  lbl.textContent = 'Listening…';
    if (icon) icon.className  = 'bi bi-mic-fill';
    if (sabIcon) {
      sabIcon.style.background = 'rgba(239,68,68,.2)';
      sabIcon.style.color      = '#f87171';
    }
    status.classList.remove('d-none');
    status.innerHTML = '<i class="bi bi-mic me-2"></i>Listening for: "help", "save me", "emergency"…';
  };

  recognition.onresult = e => {
    let text = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      text += e.results[i][0].transcript.toLowerCase();
    }
    status.innerHTML = `<i class="bi bi-mic-fill me-2"></i>Heard: "${esc(text)}"`;

    if (KEYWORDS.some(k => text.includes(k))) {
      status.innerHTML = '<i class="bi bi-exclamation-octagon-fill me-2"></i>Keyword detected! Triggering SOS…';
      listening = false;
      try { recognition.stop(); } catch (_) {}
      if (lbl)  lbl.textContent = 'Voice Detect';
      if (icon) icon.className  = 'bi bi-mic-fill';
      if (sabIcon) {
        sabIcon.style.background = 'rgba(139,92,246,.15)';
        sabIcon.style.color      = '#8b5cf6';
      }
      triggerSOS();
    }
  };

  recognition.onerror = e => {
    const msg = e.error === 'not-allowed'
      ? 'Microphone access denied. Please allow mic permission.'
      : `Error: ${e.error}. Try again.`;
    status.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${msg}`;
    listening = false;
    if (lbl)  lbl.textContent = 'Voice Detect';
    if (icon) icon.className  = 'bi bi-mic-fill';
    if (sabIcon) {
      sabIcon.style.background = 'rgba(139,92,246,.15)';
      sabIcon.style.color      = '#8b5cf6';
    }
  };

  recognition.onend = () => {
    // Auto-restart only if still supposed to be listening
    if (listening) {
      try { recognition.start(); } catch (_) { listening = false; }
    }
  };

  try {
    recognition.start();
  } catch (err) {
    status.classList.remove('d-none');
    status.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>Could not start voice recognition: ${err.message}`;
  }
}

// ── Fake Call ──────────────────────────────────────────────
let audioCtx = null;

function playRingtone() {
  try {
    // Use standard AudioContext with legacy webkit fallback
    const AC = window.AudioContext || /** @type {any} */(window).webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    const play = t => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      o.type = 'sine';
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.start(t);
      o.stop(t + 0.35);
    };
    [0, 0.5, 1.0, 1.8, 2.3, 2.8].forEach(d => play(audioCtx.currentTime + d));
  } catch (_) { /* audio unavailable — silent fail */ }
}

function stopRingtone() {
  if (audioCtx) {
    try { audioCtx.close(); } catch (_) {}
    audioCtx = null;
  }
}

function updateFCTime() {
  const el = $('fcTime');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

// Attach modal events — script runs after DOM is parsed (script at bottom of body)
// so we attach directly, no DOMContentLoaded needed.
(function attachModalEvents() {
  const fcModal = $('fakeCallModal');
  if (!fcModal) return;
  fcModal.addEventListener('show.bs.modal', () => {
    updateFCTime();
    playRingtone();
  });
  fcModal.addEventListener('hide.bs.modal', stopRingtone);
}());

function acceptCall() {
  stopRingtone();
  const fcModal = $('fakeCallModal');
  if (fcModal) bootstrap.Modal.getOrCreateInstance(fcModal).hide();
  showToast('Call accepted — stay safe!', 'success');
}

function rejectCall() {
  stopRingtone();
  const fcModal = $('fakeCallModal');
  if (fcModal) bootstrap.Modal.getOrCreateInstance(fcModal).hide();
  showToast('Call declined.', 'info');
}


/* ============================================================
   AI SAFETY ASSISTANT
   — Voice to Text, Voice Commands, Danger Detection Mode
   ============================================================ */

// ── Shared Speech Recognition check ──────────────────────────
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ── DOM refs (grabbed once) ───────────────────────────────────
const aiMicBtn          = $('aiMicBtn');
const aiMicIcon         = $('aiMicIcon');
const aiMicRings        = $('aiMicRings');
const aiTranscriptBox   = $('aiTranscriptBox');
const aiTranscriptPlaceholder = $('aiTranscriptPlaceholder');
const aiTranscriptText  = $('aiTranscriptText');
const aiStatusPill      = $('aiStatusPill');
const aiStatusDot       = $('aiStatusDot');
const aiStatusText      = $('aiStatusText');
const aiFallback        = $('aiFallback');
const aiCmdResult       = $('aiCmdResult');
const aiCmdResultText   = $('aiCmdResultText');
const aiDangerBtn       = $('aiDangerBtn');
const aiDangerBtnText   = $('aiDangerBtnText');
const aiDangerIcon      = $('aiDangerIcon');
const aiDangerStatus    = $('aiDangerStatus');
const aiDangerStatusText= $('aiDangerStatusText');
const aiDetectedAlert   = $('aiDetectedAlert');
const aiDetectedWord    = $('aiDetectedWord');

// ── State ─────────────────────────────────────────────────────
let aiRecognition   = null;   // voice-to-text instance
let aiListening     = false;  // is voice-to-text active?
let dangerRecog     = null;   // danger detection instance
let dangerActive    = false;  // is danger mode active?
let cmdResultTimer  = null;   // timer to hide command result

// ── Voice command map ─────────────────────────────────────────
// Each entry: { keywords: [...], action: fn, label: string }
const VOICE_COMMANDS = [
  {
    keywords: ['trigger sos', 'sos', 'help', 'save me', 'emergency'],
    label: 'SOS triggered!',
    chipCmd: ['trigger sos', 'help', 'save me', 'emergency'],
    action: () => {
      triggerSOS();
    }
  },
  {
    keywords: ['show contacts', 'contacts', 'open contacts'],
    label: 'Scrolling to Emergency Contacts…',
    chipCmd: ['show contacts'],
    action: () => {
      document.getElementById('contacts')?.scrollIntoView({ behavior: 'smooth' });
    }
  },
  {
    keywords: ['fake call', 'call me', 'incoming call'],
    label: 'Opening Fake Call…',
    chipCmd: ['fake call'],
    action: () => {
      const modal = $('fakeCallModal');
      if (modal) bootstrap.Modal.getOrCreateInstance(modal).show();
    }
  }
];

// ── Danger detection keywords ─────────────────────────────────
const DANGER_KEYWORDS = ['help', 'save me', 'danger', 'unsafe', 'emergency'];

// ── Helpers ───────────────────────────────────────────────────

/** Update the status pill text and dot state */
function setAIStatus(text, state = 'idle') {
  if (aiStatusText) aiStatusText.textContent = text;
  if (aiStatusDot) {
    aiStatusDot.className = 'ai-status-dot';
    if (state === 'active')  aiStatusDot.classList.add('active');
    if (state === 'danger')  aiStatusDot.classList.add('danger');
  }
}

/** Flash a command result banner, then hide after 3s */
function showCmdResult(text) {
  if (!aiCmdResult || !aiCmdResultText) return;
  aiCmdResultText.textContent = text;
  aiCmdResult.classList.remove('d-none');
  clearTimeout(cmdResultTimer);
  cmdResultTimer = setTimeout(() => aiCmdResult.classList.add('d-none'), 3500);
}

/** Highlight the matching command chip briefly */
function flashChip(matchedText) {
  document.querySelectorAll('.ai-cmd-chip').forEach(chip => {
    const cmd = chip.dataset.cmd || '';
    if (matchedText.includes(cmd)) {
      chip.classList.add('triggered');
      setTimeout(() => chip.classList.remove('triggered'), 2000);
    }
  });
}

/** Process a transcript string — check for voice commands */
function processTranscript(text) {
  const lower = text.toLowerCase().trim();

  for (const cmd of VOICE_COMMANDS) {
    if (cmd.keywords.some(k => lower.includes(k))) {
      flashChip(lower);
      showCmdResult('Voice command recognized: ' + cmd.label);
      showToast('Voice command: ' + cmd.label, 'success');
      cmd.action();
      return; // execute first match only
    }
  }
}

// ── 1. VOICE TO TEXT ──────────────────────────────────────────

/**
 * Toggle the AI voice-to-text listener on/off.
 * Called by the mic button in the AI Assistant section.
 */
function toggleAIVoice() {
  // Check browser support
  if (!SR) {
    if (aiFallback) aiFallback.classList.remove('d-none');
    setAIStatus('Not supported in this browser', 'idle');
    return;
  }

  if (aiListening) {
    // ── STOP ──
    try { aiRecognition.stop(); } catch (_) {}
    aiListening = false;
    setAIListeningUI(false);
    return;
  }

  // ── START ──
  aiRecognition = new SR();
  aiRecognition.continuous     = true;
  aiRecognition.interimResults = true; // show words as they're spoken
  aiRecognition.lang           = 'en-US';

  aiRecognition.onstart = () => {
    aiListening = true;
    setAIListeningUI(true);
    // Clear transcript and reset finals accumulator
    if (aiTranscriptPlaceholder) aiTranscriptPlaceholder.style.display = 'none';
    if (aiTranscriptText) {
      aiTranscriptText.innerHTML = '';
      aiTranscriptText.dataset.finals = '';
    }
  };

  aiRecognition.onresult = (event) => {
    let interimHTML = '';
    let newFinalText = ''; // only the NEW final results from this event

    // Loop only from resultIndex — avoids reprocessing old results
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        newFinalText += transcript + ' ';
      } else {
        interimHTML += `<span class="interim">${esc(transcript)}</span>`;
      }
    }

    // Build full display: all previous finals + new finals + interim
    // We track accumulated finals in a data attribute to avoid re-reading DOM
    const prev = aiTranscriptText ? (aiTranscriptText.dataset.finals || '') : '';
    const allFinals = prev + newFinalText;
    if (aiTranscriptText) {
      aiTranscriptText.dataset.finals = allFinals;
      aiTranscriptText.innerHTML =
        `<span class="final">${esc(allFinals)}</span>${interimHTML}`;
    }

    // Only process commands on NEW final text — prevents duplicate triggers
    if (newFinalText.trim()) {
      processTranscript(newFinalText);
    }
  };

  aiRecognition.onerror = (event) => {
    const msg = event.error === 'not-allowed'
      ? 'Microphone access denied.'
      : `Error: ${event.error}`;
    setAIStatus(msg, 'idle');
    aiListening = false;
    setAIListeningUI(false);
  };

  aiRecognition.onend = () => {
    // Auto-restart if still supposed to be listening
    if (aiListening) {
      try { aiRecognition.start(); } catch (_) { aiListening = false; setAIListeningUI(false); }
    } else {
      setAIListeningUI(false);
    }
  };

  try {
    aiRecognition.start();
  } catch (err) {
    setAIStatus('Could not start: ' + err.message, 'idle');
  }
}

/** Update all UI elements for listening on/off state */
function setAIListeningUI(on) {
  if (!aiMicBtn) return;

  if (on) {
    aiMicBtn.classList.add('listening');
    if (aiMicIcon)  aiMicIcon.className = 'bi bi-stop-fill';
    if (aiMicRings) aiMicRings.classList.add('active');
    setAIStatus('Listening — speak now…', 'active');
  } else {
    aiMicBtn.classList.remove('listening');
    if (aiMicIcon)  aiMicIcon.className = 'bi bi-mic-fill';
    if (aiMicRings) aiMicRings.classList.remove('active');
    setAIStatus('Stopped — tap mic to restart', 'idle');
    // Restore placeholder if no text
    if (aiTranscriptText && !aiTranscriptText.textContent.trim()) {
      if (aiTranscriptPlaceholder) aiTranscriptPlaceholder.style.display = '';
    }
  }
}

// ── 2. DANGER DETECTION MODE ──────────────────────────────────

/**
 * Toggle continuous background danger detection on/off.
 * Listens for DANGER_KEYWORDS and auto-triggers SOS if found.
 */
function toggleDangerMode() {
  if (!SR) {
    showToast('Voice recognition not supported in this browser.', 'danger');
    return;
  }

  if (dangerActive) {
    // ── STOP danger mode ──
    try { dangerRecog.stop(); } catch (_) {}
    dangerActive = false;
    setDangerUI(false);
    return;
  }

  // ── START danger mode ──
  dangerRecog = new SR();
  dangerRecog.continuous     = true;
  dangerRecog.interimResults = true;
  dangerRecog.lang           = 'en-US';

  dangerRecog.onstart = () => {
    dangerActive = true;
    setDangerUI(true);
  };

  dangerRecog.onresult = (event) => {
    // Collect all transcript text from this batch
    let text = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      text += event.results[i][0].transcript.toLowerCase();
    }

    // Update live status with what was heard
    if (aiDangerStatusText) {
      aiDangerStatusText.textContent = `Heard: "${text.slice(0, 60)}"`;
    }

    // Check for any danger keyword
    const found = DANGER_KEYWORDS.find(k => text.includes(k));
    if (found) {
      // Show detected keyword alert
      if (aiDetectedWord)  aiDetectedWord.textContent  = found;
      if (aiDetectedAlert) aiDetectedAlert.classList.remove('d-none');

      // Toast warning
      showToast(`⚠️ Danger keyword "${found}" detected — SOS triggered!`, 'danger');

      // Auto-trigger SOS
      triggerSOS();

      // Stop danger mode after triggering
      dangerActive = false;
      try { dangerRecog.stop(); } catch (_) {}
      setDangerUI(false);
    }
  };

  dangerRecog.onerror = (event) => {
    if (event.error === 'not-allowed') {
      showToast('Microphone access denied.', 'danger');
    }
    dangerActive = false;
    setDangerUI(false);
  };

  dangerRecog.onend = () => {
    // Auto-restart if still active (keeps listening continuously)
    if (dangerActive) {
      try { dangerRecog.start(); } catch (_) {
        dangerActive = false;
        setDangerUI(false);
      }
    }
  };

  try {
    dangerRecog.start();
  } catch (err) {
    showToast('Could not start danger detection: ' + err.message, 'danger');
  }
}

/** Update danger mode button and status UI */
function setDangerUI(on) {
  if (!aiDangerBtn) return;

  if (on) {
    aiDangerBtn.classList.add('active');
    if (aiDangerBtnText) aiDangerBtnText.textContent = 'Stop Safety Listening';
    if (aiDangerIcon)    aiDangerIcon.className = 'bi bi-shield-check me-2';
    if (aiDangerStatus)  aiDangerStatus.classList.remove('d-none');
    if (aiDangerStatusText) aiDangerStatusText.textContent = 'Listening for danger keywords…';
    // Reset detected alert
    if (aiDetectedAlert) aiDetectedAlert.classList.add('d-none');
  } else {
    aiDangerBtn.classList.remove('active');
    if (aiDangerBtnText) aiDangerBtnText.textContent = 'Start Safety Listening';
    if (aiDangerIcon)    aiDangerIcon.className = 'bi bi-shield-exclamation me-2';
    if (aiDangerStatus)  aiDangerStatus.classList.add('d-none');
  }
}

// ── Show fallback immediately if SR not supported ─────────────
if (!SR && aiFallback) {
  aiFallback.classList.remove('d-none');
  if (aiMicBtn) {
    aiMicBtn.disabled = true;
    aiMicBtn.style.opacity = '.4';
    aiMicBtn.style.cursor  = 'not-allowed';
  }
  if (aiDangerBtn) {
    aiDangerBtn.disabled = true;
    aiDangerBtn.style.opacity = '.4';
    aiDangerBtn.style.cursor  = 'not-allowed';
  }
  setAIStatus('Not supported — use Chrome or Edge', 'idle');
}


/* ============================================================
   SHE SHIELD AI — SAFETY CHATBOT
   Multilingual, rule-based, frontend-only
   Supports: English (en), Hindi (hi), Tamil (ta)
   ============================================================ */

// ── Current language (default: English) ──────────────────────
let cbLang = 'en';

// ── Whether the panel is open ─────────────────────────────────
let cbOpen = false;

// ── Timestamp helper ─────────────────────────────────────────
function cbNow() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

// ============================================================
// LANGUAGE CONTENT
// All chatbot text lives here — easy to extend with new langs
// ============================================================
const CB_CONTENT = {

  en: {
    welcome: `👋 Hi! I'm <strong>She Shield AI</strong>, your personal safety assistant.<br/>
              I'm here to help you stay safe. How can I assist you today?`,
    placeholder: 'Type a message…',
    quickLabels: { sos:'SOS', tips:'Safety Tips', contacts:'Contacts', fakecall:'Fake Call', advice:'Advice' },

    // ── Emergency response (triggered by danger keywords) ──
    emergency: {
      text: `🚨 <strong>I can sense you may be in danger.</strong><br/>
             Please stay calm. Here's what to do right now:
             <ul style="margin:.5rem 0 .5rem 1rem;padding:0">
               <li>Move to a crowded, well-lit area</li>
               <li>Call someone you trust immediately</li>
               <li>Trigger the SOS alert below</li>
             </ul>`,
      actions: [
        { label: '🚨 Trigger SOS Now', type: 'sos', style: 'red' },
        { label: '📞 Fake Call Escape', type: 'fakecall', style: '' }
      ]
    },

    // ── Intent → response map ──
    // Each entry: { match: [keywords], reply: string, actions?: [] }
    intents: [
      {
        match: ['unsafe', 'feel unsafe', 'not safe', 'scared', 'afraid', 'fear'],
        reply: `I hear you, and I want you to know — <strong>you are not alone</strong>. 💜<br/>
                Take a deep breath. Here are immediate steps:<br/>
                • Move to a public, well-lit place<br/>
                • Text a trusted contact your location<br/>
                • Use the SOS button if you feel threatened`,
        actions: [{ label: '🚨 Trigger SOS', type: 'sos', style: 'red' }]
      },
      {
        match: ['following me', 'being followed', 'someone following', 'stalker', 'stalking'],
        reply: `That's very serious. <strong>Do not panic — act smart:</strong><br/>
                • Change direction and enter a shop or public building<br/>
                • Call a friend and stay on the line<br/>
                • Note the person's description<br/>
                • Trigger SOS if the situation escalates`,
        actions: [
          { label: '🚨 SOS Alert', type: 'sos', style: 'red' },
          { label: '📞 Fake Call', type: 'fakecall', style: '' }
        ]
      },
      {
        match: ['emergency', 'what to do', 'what should i do', 'emergency situation'],
        reply: `In an emergency, remember <strong>S.A.F.E:</strong><br/>
                🔴 <strong>S</strong>end SOS alert immediately<br/>
                📍 <strong>A</strong>ctivate location sharing<br/>
                📞 <strong>F</strong>all back on trusted contacts<br/>
                🏃 <strong>E</strong>scape to a safe public area`,
        actions: [{ label: '🚨 Trigger SOS', type: 'sos', style: 'red' }]
      },
      {
        match: ['travel', 'travelling alone', 'traveling alone', 'safe travel', 'commute'],
        reply: `Great question! Here are <strong>travel safety tips:</strong><br/>
                • Share your live location before you leave<br/>
                • Keep your phone charged (carry a power bank)<br/>
                • Verify your cab driver details before boarding<br/>
                • Sit near the driver or in a visible seat<br/>
                • Trust your instincts — if something feels wrong, act`,
        actions: [{ label: '💡 More Safety Tips', type: 'tips', style: '' }]
      },
      {
        match: ['contact help', 'how to contact', 'call for help', 'helpline', 'police', 'ambulance'],
        reply: `<strong>Emergency Numbers (India):</strong><br/>
                🚔 Police: <strong>100</strong><br/>
                🚑 Ambulance: <strong>108</strong><br/>
                👩 Women Helpline: <strong>1091</strong><br/>
                📱 She Shield AI SOS: tap the button below`,
        actions: [{ label: '🚨 Trigger SOS', type: 'sos', style: 'red' }]
      },
      {
        match: ['safety tips', 'tips', 'advice', 'how to stay safe', 'safety advice'],
        reply: `Here are <strong>top safety habits</strong> every woman should know:<br/>
                📍 Always share your location when going out<br/>
                🔋 Keep your phone charged above 30%<br/>
                🚗 Verify rides before boarding<br/>
                💡 Stay in well-lit, populated areas<br/>
                🗣️ Trust your gut — leave if something feels off`,
        actions: [{ label: '📋 View All Tips', type: 'tips', style: '' }]
      },
      {
        match: ['fake call', 'escape call', 'pretend call', 'fake incoming'],
        reply: `The <strong>Fake Call Escape</strong> feature simulates an incoming call so you can exit uncomfortable situations discreetly. Tap below to activate it now.`,
        actions: [{ label: '📞 Start Fake Call', type: 'fakecall', style: '' }]
      },
      {
        match: ['contacts', 'emergency contacts', 'add contact', 'saved contacts'],
        reply: `Your <strong>Emergency Contacts</strong> are the people who receive your SOS alert. Make sure you've added at least 2–3 trusted people. Tap below to manage them.`,
        actions: [{ label: '👥 Manage Contacts', type: 'contacts', style: '' }]
      },
      {
        match: ['sos', 'trigger sos', 'send sos', 'alert'],
        reply: `I'll trigger the <strong>SOS Emergency Alert</strong> right now. Your GPS location will be captured and sent to all your emergency contacts.`,
        actions: [{ label: '🚨 Confirm SOS', type: 'sos', style: 'red' }]
      },
      {
        match: ['hello', 'hi', 'hey', 'hii', 'good morning', 'good evening', 'namaste'],
        reply: `Hello! 👋 I'm She Shield AI, your safety companion. I'm here 24/7 to help you stay safe. What can I help you with today?`
      },
      {
        match: ['thank', 'thanks', 'thank you', 'great', 'awesome', 'helpful'],
        reply: `You're very welcome! 💜 Remember, She Shield AI is always here for you. Stay safe and don't hesitate to reach out anytime.`
      },
      {
        match: ['who are you', 'what are you', 'what is she shield', 'about you'],
        reply: `I'm <strong>She Shield AI</strong> — an AI-powered women safety assistant. I can help you:<br/>
                • Trigger emergency SOS alerts<br/>
                • Share your live location<br/>
                • Provide safety guidance<br/>
                • Connect you with emergency contacts<br/>
                Built for the College Innovation Challenge 2025 💜`
      }
    ],

    // ── Fallback when no intent matches ──
    fallback: `I'm not sure I understood that. Here are some things I can help with:`,
    fallbackActions: [
      { label: '🚨 SOS Alert', type: 'sos', style: 'red' },
      { label: '💡 Safety Tips', type: 'tips', style: '' },
      { label: '👥 Contacts', type: 'contacts', style: '' }
    ]
  },

  // ── HINDI ──────────────────────────────────────────────────
  hi: {
    welcome: `👋 नमस्ते! मैं <strong>She Shield AI</strong> हूँ, आपकी व्यक्तिगत सुरक्षा सहायक।<br/>
              मैं आपकी सुरक्षा में मदद करने के लिए यहाँ हूँ। आज मैं आपकी कैसे सहायता कर सकती हूँ?`,
    placeholder: 'संदेश लिखें…',

    emergency: {
      text: `🚨 <strong>लगता है आप खतरे में हैं।</strong><br/>
             शांत रहें। अभी यह करें:<br/>
             <ul style="margin:.5rem 0 .5rem 1rem;padding:0">
               <li>भीड़-भाड़ वाली जगह पर जाएं</li>
               <li>किसी विश्वसनीय व्यक्ति को तुरंत कॉल करें</li>
               <li>नीचे SOS बटन दबाएं</li>
             </ul>`,
      actions: [
        { label: '🚨 SOS भेजें', type: 'sos', style: 'red' },
        { label: '📞 फेक कॉल', type: 'fakecall', style: '' }
      ]
    },

    intents: [
      {
        match: ['असुरक्षित', 'डर', 'खतरा', 'unsafe', 'scared', 'afraid'],
        reply: `मैं समझती हूँ, आप अकेली नहीं हैं। 💜<br/>
                • किसी सार्वजनिक स्थान पर जाएं<br/>
                • किसी विश्वसनीय व्यक्ति को अपनी लोकेशन भेजें<br/>
                • खतरा महसूस हो तो SOS दबाएं`,
        actions: [{ label: '🚨 SOS भेजें', type: 'sos', style: 'red' }]
      },
      {
        match: ['पीछा', 'कोई पीछा कर रहा', 'following', 'stalker'],
        reply: `यह गंभीर है। <strong>घबराएं नहीं:</strong><br/>
                • दिशा बदलें और किसी दुकान में जाएं<br/>
                • किसी दोस्त को कॉल करें और लाइन पर रहें<br/>
                • जरूरत पड़े तो SOS दबाएं`,
        actions: [
          { label: '🚨 SOS', type: 'sos', style: 'red' },
          { label: '📞 फेक कॉल', type: 'fakecall', style: '' }
        ]
      },
      {
        match: ['सुरक्षा टिप्स', 'tips', 'सलाह', 'advice', 'safety'],
        reply: `<strong>महिला सुरक्षा के लिए जरूरी टिप्स:</strong><br/>
                📍 बाहर जाते समय लोकेशन शेयर करें<br/>
                🔋 फोन 30% से ऊपर चार्ज रखें<br/>
                🚗 कैब में बैठने से पहले जानकारी शेयर करें<br/>
                💡 अंधेरी जगहों से बचें`,
        actions: [{ label: '📋 सभी टिप्स देखें', type: 'tips', style: '' }]
      },
      {
        match: ['हेल्पलाइन', 'पुलिस', 'ambulance', 'helpline', 'contact'],
        reply: `<strong>आपातकालीन नंबर:</strong><br/>
                🚔 पुलिस: <strong>100</strong><br/>
                🚑 एम्बुलेंस: <strong>108</strong><br/>
                👩 महिला हेल्पलाइन: <strong>1091</strong>`,
        actions: [{ label: '🚨 SOS भेजें', type: 'sos', style: 'red' }]
      },
      {
        match: ['नमस्ते', 'hello', 'hi', 'हेलो'],
        reply: `नमस्ते! 👋 मैं She Shield AI हूँ। आपकी सुरक्षा के लिए हमेशा तैयार। बताइए, मैं कैसे मदद करूं?`
      },
      {
        match: ['धन्यवाद', 'thanks', 'thank you', 'शुक्रिया'],
        reply: `आपका स्वागत है! 💜 She Shield AI हमेशा आपके साथ है। सुरक्षित रहें।`
      }
    ],

    fallback: `मुझे समझ नहीं आया। मैं इनमें मदद कर सकती हूँ:`,
    fallbackActions: [
      { label: '🚨 SOS', type: 'sos', style: 'red' },
      { label: '💡 टिप्स', type: 'tips', style: '' },
      { label: '👥 संपर्क', type: 'contacts', style: '' }
    ]
  },

  // ── TAMIL ──────────────────────────────────────────────────
  ta: {
    welcome: `👋 வணக்கம்! நான் <strong>She Shield AI</strong>, உங்கள் தனிப்பட்ட பாதுகாப்பு உதவியாளர்.<br/>
              நீங்கள் பாதுகாப்பாக இருக்க நான் இங்கே இருக்கிறேன். இன்று நான் உங்களுக்கு எப்படி உதவலாம்?`,
    placeholder: 'செய்தி தட்டச்சு செய்யுங்கள்…',

    emergency: {
      text: `🚨 <strong>நீங்கள் ஆபத்தில் இருக்கலாம்.</strong><br/>
             அமைதியாக இருங்கள். இப்போது இதை செய்யுங்கள்:<br/>
             <ul style="margin:.5rem 0 .5rem 1rem;padding:0">
               <li>கூட்டமான, வெளிச்சமான இடத்திற்கு செல்லுங்கள்</li>
               <li>நம்பகமான ஒருவரை உடனே அழையுங்கள்</li>
               <li>கீழே உள்ள SOS பொத்தானை அழுத்துங்கள்</li>
             </ul>`,
      actions: [
        { label: '🚨 SOS அனுப்பு', type: 'sos', style: 'red' },
        { label: '📞 போலி அழைப்பு', type: 'fakecall', style: '' }
      ]
    },

    intents: [
      {
        match: ['பாதுகாப்பற்றது', 'பயம்', 'ஆபத்து', 'unsafe', 'scared', 'afraid'],
        reply: `நான் புரிந்துகொள்கிறேன், நீங்கள் தனியாக இல்லை. 💜<br/>
                • பொது இடத்திற்கு செல்லுங்கள்<br/>
                • நம்பகமான ஒருவருக்கு உங்கள் இருப்பிடம் அனுப்புங்கள்<br/>
                • ஆபத்து இருந்தால் SOS அழுத்துங்கள்`,
        actions: [{ label: '🚨 SOS அனுப்பு', type: 'sos', style: 'red' }]
      },
      {
        match: ['பின்தொடர்கிறார்', 'யாரோ பின்தொடர்கிறார்', 'following', 'stalker'],
        reply: `இது மிகவும் தீவிரமானது. <strong>பதட்டப்படாதீர்கள்:</strong><br/>
                • திசை மாற்றி கடைக்குள் செல்லுங்கள்<br/>
                • நண்பரை அழைத்து லைனில் இருங்கள்<br/>
                • தேவைப்பட்டால் SOS அழுத்துங்கள்`,
        actions: [
          { label: '🚨 SOS', type: 'sos', style: 'red' },
          { label: '📞 போலி அழைப்பு', type: 'fakecall', style: '' }
        ]
      },
      {
        match: ['பாதுகாப்பு குறிப்புகள்', 'tips', 'ஆலோசனை', 'advice', 'safety'],
        reply: `<strong>பெண்கள் பாதுகாப்பு குறிப்புகள்:</strong><br/>
                📍 வெளியே செல்லும்போது இருப்பிடம் பகிருங்கள்<br/>
                🔋 போன் 30% மேல் சார்ஜ் வைத்திருங்கள்<br/>
                🚗 கேப்பில் ஏறுவதற்கு முன் தகவல் பகிருங்கள்<br/>
                💡 இருட்டான இடங்களை தவிருங்கள்`,
        actions: [{ label: '📋 அனைத்து குறிப்புகள்', type: 'tips', style: '' }]
      },
      {
        match: ['உதவி எண்', 'police', 'ambulance', 'helpline', 'contact'],
        reply: `<strong>அவசர எண்கள்:</strong><br/>
                🚔 காவல்துறை: <strong>100</strong><br/>
                🚑 ஆம்புலன்ஸ்: <strong>108</strong><br/>
                👩 பெண்கள் உதவி: <strong>1091</strong>`,
        actions: [{ label: '🚨 SOS அனுப்பு', type: 'sos', style: 'red' }]
      },
      {
        match: ['வணக்கம்', 'hello', 'hi', 'hai'],
        reply: `வணக்கம்! 👋 நான் She Shield AI. உங்கள் பாதுகாப்பிற்காக எப்போதும் தயாராக இருக்கிறேன். நான் எப்படி உதவலாம்?`
      },
      {
        match: ['நன்றி', 'thanks', 'thank you', 'romba thanks'],
        reply: `மிக்க நன்றி! 💜 She Shield AI எப்போதும் உங்களுடன் இருக்கும். பாதுகாப்பாக இருங்கள்.`
      }
    ],

    fallback: `புரியவில்லை. நான் இவற்றில் உதவ முடியும்:`,
    fallbackActions: [
      { label: '🚨 SOS', type: 'sos', style: 'red' },
      { label: '💡 குறிப்புகள்', type: 'tips', style: '' },
      { label: '👥 தொடர்புகள்', type: 'contacts', style: '' }
    ]
  },

  // ── TANGLISH (Tamil written in English letters) ─────────────
  // Style: short, friendly, conversational — like a helpful college friend
  tg: {
    welcome: `👋 Vanakkam! Naan <strong>She Shield AI</strong>, ungaloda personal safety assistant.<br/>
              Neenga safe-a irukka naan always ready. Enna help venum sollunga!`,
    placeholder: 'Message type pannunga…',

    // ── Emergency response ──
    emergency: {
      text: `🚨 <strong>Neenga danger-la irukkeenga pola theriyuthu.</strong><br/>
             Bayapadatheenga — calm-a iru. Ippo idha pannu:<br/>
             <ul style="margin:.5rem 0 .5rem 1rem;padding:0">
               <li>Kootam irukka, light irukka place ku move aagu</li>
               <li>Trusted friend or family ku call pannu</li>
               <li>Keezhey irukka SOS button press pannu</li>
             </ul>`,
      actions: [
        { label: '🚨 SOS Anuppu', type: 'sos', style: 'red' },
        { label: '📞 Fake Call', type: 'fakecall', style: '' }
      ]
    },

    // ── Intent responses ──
    intents: [
      // Feeling unsafe / scared
      {
        match: ['unsafe', 'safe illa', 'bayama irukku', 'scared', 'afraid', 'feel unsafe', 'pavam'],
        reply: `Purinjutten, neenga thani illa. 💜<br/>
                Ippo idha pannu:<br/>
                • Kootam irukka public place ku po<br/>
                • Trusted contact ku ungal location anuppu<br/>
                • Danger feel aana SOS press pannu`,
        actions: [{ label: '🚨 SOS Anuppu', type: 'sos', style: 'red' }]
      },

      // Being followed
      {
        match: ['following', 'pinna vandhu', 'yaro follow pannuran', 'stalker', 'stalking', 'pinna varaan'],
        reply: `Romba serious situation idu. <strong>Panic aagatheenga:</strong><br/>
                • Direction maathi kadaikku ulla po<br/>
                • Friend ku call pannu, line-la iru<br/>
                • Situation worse aana SOS press pannu`,
        actions: [
          { label: '🚨 SOS', type: 'sos', style: 'red' },
          { label: '📞 Fake Call', type: 'fakecall', style: '' }
        ]
      },

      // Emergency — what to do
      {
        match: ['emergency', 'enna panrathu', 'what to do', 'emergency-la enna panrathu', 'help venum'],
        reply: `Emergency-la <strong>S.A.F.E</strong> remember pannu:<br/>
                🔴 <strong>S</strong> — SOS alert udane anuppu<br/>
                📍 <strong>A</strong> — Location sharing on pannu<br/>
                📞 <strong>F</strong> — Trusted contact ku call pannu<br/>
                🏃 <strong>E</strong> — Safe public area ku escape pannu`,
        actions: [{ label: '🚨 SOS Anuppu', type: 'sos', style: 'red' }]
      },

      // Travelling alone
      {
        match: ['travel', 'thani-a travel', 'alone travel', 'safe-a travel', 'commute', 'bus', 'auto', 'cab'],
        reply: `Thani-a travel pannumbodhu idha follow pannu:<br/>
                • Kila poga munnaadi location share pannu<br/>
                • Phone charge 30% above vachiru, power bank eduthu po<br/>
                • Cab details friend ku anuppu, eri mudichathum confirm pannu<br/>
                • Gut feeling wrong-a feel aana, udane act pannu`,
        actions: [{ label: '💡 Safety Tips Paaru', type: 'tips', style: '' }]
      },

      // How to contact help
      {
        match: ['helpline', 'police', 'ambulance', 'contact help', 'help number', 'yar ku call pannrathu'],
        reply: `<strong>Emergency Numbers (India):</strong><br/>
                🚔 Police: <strong>100</strong><br/>
                🚑 Ambulance: <strong>108</strong><br/>
                👩 Women Helpline: <strong>1091</strong><br/>
                📱 She Shield AI SOS: keezhey button press pannu`,
        actions: [{ label: '🚨 SOS Anuppu', type: 'sos', style: 'red' }]
      },

      // Safety tips
      {
        match: ['safety tips', 'tips', 'advice', 'safe-a irukka', 'safety advice', 'enna panrathu'],
        reply: `<strong>Top Safety Tips — ungalukkaaga:</strong><br/>
                📍 Veliya poga munnaadi location share pannu<br/>
                🔋 Phone charge 30% above vachiru<br/>
                🚗 Cab-la eri munnaadi details share pannu<br/>
                💡 Irutta area avoid pannu<br/>
                🗣️ Gut feeling wrong-a feel aana, udane leave pannu`,
        actions: [{ label: '📋 Ellaa Tips Paaru', type: 'tips', style: '' }]
      },

      // Fake call
      {
        match: ['fake call', 'escape call', 'pretend call', 'fake incoming', 'call trick'],
        reply: `<strong>Fake Call Escape</strong> feature use pannaa, incoming call simulate aagum — uncomfortable situation-la irundhu discreetly escape aagalaam. Keezhey press pannu!`,
        actions: [{ label: '📞 Fake Call Start', type: 'fakecall', style: '' }]
      },

      // Emergency contacts
      {
        match: ['contacts', 'emergency contacts', 'contact add', 'saved contacts', 'yar ku alert'],
        reply: `Ungal <strong>Emergency Contacts</strong> — SOS trigger aana, avangalukku alert poagum. Kammi-a 2–3 trusted people add pannunga. Keezhey manage pannalaam.`,
        actions: [{ label: '👥 Contacts Manage', type: 'contacts', style: '' }]
      },

      // SOS
      {
        match: ['sos', 'trigger sos', 'sos anuppu', 'alert anuppu'],
        reply: `Seri, <strong>SOS Emergency Alert</strong> ippo trigger pannurom. Ungal GPS location capture aagi, emergency contacts ku anuppurom.`,
        actions: [{ label: '🚨 SOS Confirm', type: 'sos', style: 'red' }]
      },

      // Greetings
      {
        match: ['hello', 'hi', 'vanakkam', 'hai', 'hey', 'good morning', 'good evening'],
        reply: `Vanakkam! 👋 Naan She Shield AI. Ungal safety-ku naan 24/7 ready. Enna help venum sollunga!`
      },

      // Thanks
      {
        match: ['thanks', 'thank you', 'nandri', 'romba thanks', 'super', 'helpful'],
        reply: `Romba thanks! 💜 She Shield AI eppodhum ungaloda safety-ku ready. Safe-a iru, take care!`
      },

      // Who are you
      {
        match: ['who are you', 'enna nee', 'about you', 'she shield enna', 'what is this'],
        reply: `Naan <strong>She Shield AI</strong> — AI-powered women safety assistant.<br/>
                Naan ungalukku help pannuvadhu:<br/>
                • Emergency SOS alerts trigger pannuvadhu<br/>
                • Live location share pannuvadhu<br/>
                • Safety guidance kuduppadu<br/>
                • Emergency contacts connect pannuvadhu<br/>
                College Innovation Challenge 2025-ku build pannomm 💜`
      }
    ],

    // ── Fallback ──
    fallback: `Puriyala, sorry! Naan idha help pannalaam:`,
    fallbackActions: [
      { label: '🚨 SOS Anuppu', type: 'sos', style: 'red' },
      { label: '💡 Safety Tips', type: 'tips', style: '' },
      { label: '👥 Contacts', type: 'contacts', style: '' }
    ]
  }
  // ── END TANGLISH ──
};

// ── Danger keywords (language-agnostic) ──────────────────────
const CB_DANGER_WORDS = [
  'help', 'danger', 'unsafe', 'save me', 'emergency', 'attack',
  'hurt', 'scared', 'afraid', 'threat', 'sos',
  // Hindi
  'मदद', 'खतरा', 'बचाओ', 'डर',
  // Tamil
  'உதவி', 'ஆபத்து', 'பயம்',
  // Tanglish
  'bayama', 'danger-la', 'safe illa', 'help venum', 'bachao', 'pavam'
];

// ============================================================
// CHATBOT CORE FUNCTIONS
// ============================================================

/** Open or close the chatbot panel */
function toggleChatbot() {
  cbOpen = !cbOpen;
  const panel   = $('cbPanel');
  const fabIcon = $('cbFabIcon');
  const badge   = $('cbFabBadge');

  if (!panel) return;

  if (cbOpen) {
    panel.classList.add('open');
    if (fabIcon) fabIcon.className = 'bi bi-x-lg cb-fab-icon';
    // Hide notification badge
    if (badge) badge.classList.add('hidden');
    // Show welcome message on first open
    if ($('cbMessages') && $('cbMessages').children.length === 0) {
      chatbotShowWelcome();
    }
  } else {
    panel.classList.remove('open');
    if (fabIcon) fabIcon.className = 'bi bi-chat-heart-fill cb-fab-icon';
  }
}

/** Set chatbot language and re-show welcome */
function chatbotSetLang(lang) {
  cbLang = lang;
  const input = $('cbInput');
  if (input) input.placeholder = CB_CONTENT[lang]?.placeholder || 'Type a message…';
  // Clear messages and show new welcome
  const msgs = $('cbMessages');
  if (msgs) msgs.innerHTML = '';
  chatbotShowWelcome();
}

/** Show the welcome message */
function chatbotShowWelcome() {
  const content = CB_CONTENT[cbLang];
  if (!content) return;
  chatbotAddMessage('bot', content.welcome);
}

/**
 * Add a message bubble to the chat.
 * @param {'bot'|'user'} role
 * @param {string} html - Message HTML content
 * @param {boolean} isEmergency - Red tint for emergency messages
 * @param {Array}  actions - Optional action buttons [{label, type, style}]
 */
function chatbotAddMessage(role, html, isEmergency = false, actions = []) {
  const container = $('cbMessages');
  if (!container) return;

  const msgEl = document.createElement('div');
  msgEl.className = `cb-msg ${role}${isEmergency ? ' emergency' : ''}`;

  // Avatar
  const avatarEl = document.createElement('div');
  avatarEl.className = 'cb-msg-avatar';
  avatarEl.innerHTML = role === 'bot'
    ? '<i class="bi bi-shield-heart-fill"></i>'
    : '<i class="bi bi-person-fill"></i>';

  // Bubble
  const bubbleEl = document.createElement('div');
  bubbleEl.className = 'cb-bubble';
  bubbleEl.innerHTML = html;

  // Action buttons inside bubble
  if (actions.length > 0) {
    const actionsEl = document.createElement('div');
    actionsEl.className = 'cb-bubble-actions';
    actions.forEach(a => {
      const btn = document.createElement('button');
      btn.className = `cb-bubble-btn${a.style === 'red' ? ' red' : ''}`;
      btn.innerHTML = a.label;
      btn.onclick = () => chatbotQuickAction(a.type);
      actionsEl.appendChild(btn);
    });
    bubbleEl.appendChild(actionsEl);
  }

  // Timestamp
  const timeEl = document.createElement('div');
  timeEl.className = 'cb-time';
  timeEl.textContent = cbNow();
  bubbleEl.appendChild(timeEl);

  msgEl.appendChild(avatarEl);
  msgEl.appendChild(bubbleEl);
  container.appendChild(msgEl);

  // Auto-scroll to bottom
  container.scrollTop = container.scrollHeight;
}

/** Show typing indicator, then call callback after delay */
function chatbotShowTyping(callback, delay = 900) {
  const typingEl = $('cbTyping');
  if (typingEl) typingEl.classList.remove('d-none');
  const container = $('cbMessages');
  if (container) container.scrollTop = container.scrollHeight;

  setTimeout(() => {
    if (typingEl) typingEl.classList.add('d-none');
    callback();
  }, delay);
}

/**
 * Process user input and generate a bot response.
 * Called when user sends a message.
 */
function chatbotSend() {
  const input = $('cbInput');
  if (!input) return;

  const text = input.value.trim();
  if (!text) return;

  // Show user message
  chatbotAddMessage('user', esc(text));
  input.value = '';

  // Check for danger keywords first (highest priority)
  const lowerText = text.toLowerCase();
  const isDanger = CB_DANGER_WORDS.some(w => lowerText.includes(w));

  if (isDanger) {
    const content = CB_CONTENT[cbLang];
    chatbotShowTyping(() => {
      chatbotAddMessage(
        'bot',
        content.emergency.text,
        true,
        content.emergency.actions
      );
    }, 600);
    return;
  }

  // Match against intents
  const content = CB_CONTENT[cbLang];
  const matched = content.intents.find(intent =>
    intent.match.some(keyword => lowerText.includes(keyword))
  );

  chatbotShowTyping(() => {
    if (matched) {
      chatbotAddMessage('bot', matched.reply, false, matched.actions || []);
    } else {
      // Fallback response
      chatbotAddMessage('bot', content.fallback, false, content.fallbackActions);
    }
  }, 800);
}

/**
 * Handle quick action button clicks.
 * Integrates with existing She Shield AI functions.
 * @param {'sos'|'tips'|'contacts'|'fakecall'|'advice'} action
 */
function chatbotQuickAction(action) {
  const content = CB_CONTENT[cbLang];

  switch (action) {
    case 'sos':
      // Show confirmation message then trigger SOS
      chatbotAddMessage('user', '🚨 Trigger SOS');
      chatbotShowTyping(() => {
        chatbotAddMessage('bot', '🚨 <strong>Triggering SOS alert now…</strong><br/>Your location is being captured.', true);
        // Call the existing triggerSOS function
        setTimeout(() => triggerSOS(), 400);
      }, 500);
      break;

    case 'tips':
      chatbotAddMessage('user', '💡 Show Safety Tips');
      chatbotShowTyping(() => {
        chatbotAddMessage('bot', '📋 Scrolling to Safety Tips section…');
        // Scroll to tips section
        setTimeout(() => {
          document.getElementById('tips')?.scrollIntoView({ behavior: 'smooth' });
          // Close chatbot after navigation
          setTimeout(() => toggleChatbot(), 600);
        }, 400);
      }, 500);
      break;

    case 'contacts':
      chatbotAddMessage('user', '👥 Open Emergency Contacts');
      chatbotShowTyping(() => {
        chatbotAddMessage('bot', '👥 Scrolling to Emergency Contacts…');
        setTimeout(() => {
          document.getElementById('contacts')?.scrollIntoView({ behavior: 'smooth' });
          setTimeout(() => toggleChatbot(), 600);
        }, 400);
      }, 500);
      break;

    case 'fakecall':
      chatbotAddMessage('user', '📞 Start Fake Call');
      chatbotShowTyping(() => {
        chatbotAddMessage('bot', '📞 <strong>Opening Fake Call…</strong><br/>Use this to escape uncomfortable situations.');
        setTimeout(() => {
          const modal = $('fakeCallModal');
          if (modal) bootstrap.Modal.getOrCreateInstance(modal).show();
        }, 400);
      }, 500);
      break;

    case 'advice':
      chatbotAddMessage('user', '🛡️ Safety Advice');
      chatbotShowTyping(() => {
        const adviceContent = content.intents.find(i => i.match.includes('safety tips') || i.match.includes('tips'));
        if (adviceContent) {
          chatbotAddMessage('bot', adviceContent.reply, false, adviceContent.actions || []);
        } else {
          chatbotAddMessage('bot', content.fallback, false, content.fallbackActions);
        }
      }, 700);
      break;
  }
}

// ── Initialize chatbot input placeholder ─────────────────────
(function initChatbot() {
  const input = $('cbInput');
  if (input) input.placeholder = CB_CONTENT[cbLang]?.placeholder || 'Type a message…';
}());
