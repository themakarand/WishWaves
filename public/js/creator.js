/* ══════════════════════════════════════════════════════════════════
   creator.js  —  WishWave creator flow
══════════════════════════════════════════════════════════════════ */

// ── State ────────────────────────────────────────────────────────
const state = {
  occasion:    null,
  fromName:    '',
  toName:      '',
  photos:      [],       // File objects
  message:     '',
  qrDataUrl:   '',
  surpriseUrl: '',
};

// ── Init ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadOccasions();
  initUploadZone();
  initTextarea();
});

// ── Step navigation ──────────────────────────────────────────────
function goToStep(n) {
  document.querySelectorAll('.creator-step').forEach(el => el.classList.remove('active'));
  document.getElementById(`step-${n}`).classList.add('active');

  document.querySelectorAll('.step').forEach(el => {
    const s = parseInt(el.dataset.step);
    el.classList.toggle('active', s === n);
    el.classList.toggle('done',   s < n);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── STEP 1: Load occasions ────────────────────────────────────────
async function loadOccasions() {
  try {
    const res  = await fetch('/api/occasions');
    const list = await res.json();
    const grid = document.getElementById('occasion-grid');
    grid.innerHTML = '';

    list.forEach(occ => {
      const card = document.createElement('div');
      card.className = 'occasion-card';
      card.innerHTML = `
        <span class="oc-emoji">${occ.emoji}</span>
        <span class="oc-label">${occ.label}</span>
      `;
      card.style.background = occ.gradient;
      card.addEventListener('click', () => selectOccasion(occ.key, card));
      grid.appendChild(card);
    });
  } catch (e) {
    showToast('Could not load occasions. Please refresh.', 'error');
  }
}

function selectOccasion(key, card) {
  document.querySelectorAll('.occasion-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  state.occasion = key;
  setTimeout(() => goToStep(2), 300);
}

// ── STEP 2: Validate details ──────────────────────────────────────
function validateDetails() {
  const from = document.getElementById('fromName').value.trim();
  const to   = document.getElementById('toName').value.trim();
  if (!from) { showToast('Please enter your name', 'error'); return; }
  if (!to)   { showToast('Please enter their name', 'error'); return; }
  state.fromName = from;
  state.toName   = to;
  goToStep(3);
}

// ── STEP 3: Photo upload ──────────────────────────────────────────
function initUploadZone() {
  const zone  = document.getElementById('upload-zone');
  const input = document.getElementById('photo-input');

  zone.addEventListener('click', () => input.click());

  zone.addEventListener('dragover', e => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    addFiles([...e.dataTransfer.files]);
  });

  input.addEventListener('change', () => {
    addFiles([...input.files]);
    input.value = '';
  });
}

function addFiles(files) {
  const remaining = 10 - state.photos.length;
  if (remaining <= 0) { showToast('Maximum 10 photos allowed', 'error'); return; }

  const maxBytes = 10 * 1024 * 1024;
  const valid = [];
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    if (f.size > maxBytes) {
      showToast(`"${f.name}" is over 10 MB — skipped`, 'error');
      continue;
    }
    valid.push(f);
  }

  const toAdd = valid.slice(0, remaining);
  state.photos.push(...toAdd);
  renderPreviews();
}

function removePhoto(index) {
  state.photos.splice(index, 1);
  renderPreviews();
}

let previewUrls = [];
function renderPreviews() {
  previewUrls.forEach(u => URL.revokeObjectURL(u));
  previewUrls = [];

  const container = document.getElementById('photo-preview');
  const countEl   = document.getElementById('photo-count');
  container.innerHTML = '';

  state.photos.forEach((file, i) => {
    const url  = URL.createObjectURL(file);
    previewUrls.push(url);
    const item = document.createElement('div');
    item.className = 'preview-item';
    item.innerHTML = `
      <img src="${url}" alt="Photo ${i + 1}" />
      <button class="preview-remove" onclick="removePhoto(${i})">✕</button>
    `;
    container.appendChild(item);
  });

  countEl.textContent = `${state.photos.length} / 10 photographs selected`;
}

// ── STEP 4: Messages (multi-select + custom) ──────────────────────
let selectedPresets = new Set();

async function loadPresetMessages() {
  if (!state.occasion) return;
  try {
    const res  = await fetch(`/api/messages/${state.occasion}`);
    const msgs = await res.json();
    const container = document.getElementById('preset-messages');
    container.innerHTML = '';
    selectedPresets.clear();

    msgs.forEach((msg) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-msg';
      btn.innerHTML = `<span class="preset-check">✦</span><span class="preset-text"></span>`;
      btn.querySelector('.preset-text').textContent = msg;

      btn.addEventListener('click', () => {
        if (selectedPresets.has(msg)) {
          selectedPresets.delete(msg);
          btn.classList.remove('chosen');
        } else {
          selectedPresets.add(msg);
          btn.classList.add('chosen');
        }
      });
      container.appendChild(btn);
    });
  } catch (e) {
    console.warn('Could not load preset messages');
  }
}

// Override goToStep to also load messages when going to step 4
const _origGoToStep = goToStep;
window.goToStep = function(n) {
  _origGoToStep(n);
  if (n === 4) loadPresetMessages();
};

function initTextarea() {
  const ta = document.getElementById('custom-message');
  ta.addEventListener('input', () => {
    updateCharCount(ta.value);
  });
}

function updateCharCount(val) {
  document.getElementById('char-count').textContent = `${val.length} / 600`;
}

// ── STEP 5: Generate & QR ─────────────────────────────────────────
async function generateSurprise() {
  const customMsg = document.getElementById('custom-message').value.trim();
  const parts     = [...selectedPresets];
  if (customMsg) parts.push(customMsg);
  const finalMsg  = parts.join('\n\n');

  if (!finalMsg) {
    showToast('Please select at least one note or write a message', 'error');
    return;
  }
  state.message = finalMsg;

  // Disable button
  const genBtn    = document.querySelector('.btn-generate');
  const genText   = document.getElementById('generate-text');
  const genLoader = document.getElementById('generate-loader');
  genBtn.disabled    = true;
  genText.hidden     = true;
  genLoader.hidden   = false;

  try {
    const formData = new FormData();
    formData.append('occasion',  state.occasion);
    formData.append('fromName',  state.fromName);
    formData.append('toName',    state.toName);
    formData.append('message',   state.message);
    state.photos.forEach(file => formData.append('images', file));

    const res  = await fetch('/api/create', { method: 'POST', body: formData });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Server error');

    state.qrDataUrl   = data.qrCode;
    state.surpriseUrl = data.surpriseUrl;

    // Populate QR step
    document.getElementById('qr-image').src       = data.qrCode;
    document.getElementById('qr-to-name').textContent = state.toName;
    document.getElementById('qr-url-text').textContent = data.surpriseUrl;
    document.getElementById('qr-occasion-badge').textContent = `🎉 ${state.occasion.toUpperCase()}`;

    goToStep(5);
    showToast('Surprise created! 🎉', 'success');

  } catch (err) {
    showToast(err.message || 'Something went wrong', 'error');
  } finally {
    genBtn.disabled    = false;
    genText.hidden     = false;
    genLoader.hidden   = true;
  }
}

// ── QR Actions ────────────────────────────────────────────────────
function downloadQR() {
  const link = document.createElement('a');
  link.href     = state.qrDataUrl;
  link.download = `WishWave-${state.toName}-QR.png`;
  link.click();
  showToast('QR Code downloaded! 📲', 'success');
}

function copyLink() {
  navigator.clipboard.writeText(state.surpriseUrl)
    .then(() => {
      const btn = document.getElementById('btn-copy');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
      showToast('Link copied! 📋', 'success');
    })
    .catch(() => showToast('Could not copy. Try manually.', 'error'));
}

function previewSurprise() {
  if (!state.surpriseUrl) return;
  window.open(state.surpriseUrl, '_blank', 'noopener');
}

async function shareWhatsApp() {
  if (!state.qrDataUrl) return;
  const caption = `Hey ${state.toName}, I made a private surprise for you! Scan this QR code with Google Lens or your camera to unveil it ✨`;

  try {
    const res  = await fetch(state.qrDataUrl);
    const blob = await res.blob();
    const file = new File([blob], `WishWave-${state.toName}-QR.png`, { type: 'image/png' });

    // Mobile / supported browsers: native share sheet sends the QR image directly to WhatsApp
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: `WishWave Keepsake for ${state.toName}`,
        text:  caption,
      });
      return;
    }

    // Desktop fallback: copy QR image to clipboard + download + open WhatsApp Web
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast('QR image copied! Paste (Ctrl+V) in WhatsApp 📲', 'success');
      } catch {
        downloadQR();
        showToast('QR downloaded! Attach it in WhatsApp 📲', 'success');
      }
    } else {
      downloadQR();
      showToast('QR downloaded! Attach it in WhatsApp 📲', 'success');
    }

    window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener');
  } catch (err) {
    if (err.name !== 'AbortError') {
      window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener');
    }
  }
}

function createNew() {
  // Reset state
  state.occasion    = null;
  state.fromName    = '';
  state.toName      = '';
  state.photos      = [];
  state.message     = '';
  state.qrDataUrl   = '';
  state.surpriseUrl = '';

  // Reset form fields
  selectedPresets.clear();
  document.getElementById('fromName').value     = '';
  document.getElementById('toName').value       = '';
  document.getElementById('custom-message').value = '';
  document.getElementById('photo-preview').innerHTML = '';
  document.getElementById('photo-count').textContent = '0 / 10 photographs selected';
  document.getElementById('char-count').textContent  = '0 / 600';
  document.querySelectorAll('.occasion-card').forEach(c => c.classList.remove('selected'));

  goToStep(1);
}

// ── Toast helper ─────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className   = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}
