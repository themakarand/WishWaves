/* ══════════════════════════════════════════════════════════════════
   creator.js  —  WishWave creator flow
══════════════════════════════════════════════════════════════════ */

// ── State ────────────────────────────────────────────────────────
const DRAFT_KEY = 'wishwave_creator_draft';

const state = {
  step:        1,
  occasion:    null,
  fromName:    '',
  toName:      '',
  photos:      [],       // File objects
  message:     '',
  qrDataUrl:   '',
  surpriseUrl: '',
  promoCode:   '',
  paymentData: null,
};

let paymentConfig = { enabled: false, keyId: '', priceInr: 49, hasPromo: false };
let selectedPresets = new Set();
let selectedReasons = new Set();
let customReasons   = [];

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      step:        state.step,
      occasion:    state.occasion,
      fromName:    state.fromName,
      toName:      state.toName,
      selectedPresets: [...selectedPresets],
      selectedReasons: [...selectedReasons],
      customReasons,
      customMessage: document.getElementById('custom-message')?.value || '',
      message:     state.message,
      qrDataUrl:   state.qrDataUrl,
      surpriseUrl: state.surpriseUrl,
      promoCode:   state.promoCode,
      paymentData: state.paymentData,
    }));
  } catch (e) { /* ignore storage quota errors */ }
}

function restoreDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);

    // If user is on Step 1 (or draft is invalid), clear session and start fresh
    if (!d.step || d.step <= 1) {
      localStorage.removeItem(DRAFT_KEY);
      return;
    }

    if (d.occasion)    state.occasion    = d.occasion;
    if (d.fromName)    state.fromName    = d.fromName;
    if (d.toName)      state.toName      = d.toName;
    if (d.message)     state.message     = d.message;
    if (d.qrDataUrl)   state.qrDataUrl   = d.qrDataUrl;
    if (d.surpriseUrl) state.surpriseUrl = d.surpriseUrl;
    if (d.promoCode)   state.promoCode   = d.promoCode;
    if (d.paymentData) state.paymentData = d.paymentData;
    if (Array.isArray(d.selectedPresets)) {
      selectedPresets = new Set(d.selectedPresets);
    }
    if (Array.isArray(d.selectedReasons)) {
      selectedReasons = new Set(d.selectedReasons);
    }
    if (Array.isArray(d.customReasons)) {
      customReasons = d.customReasons;
      renderCustomReasons();
    }

    if (d.fromName) document.getElementById('fromName').value = d.fromName;
    if (d.toName)   document.getElementById('toName').value   = d.toName;
    if (d.customMessage) {
      const ta = document.getElementById('custom-message');
      ta.value = d.customMessage;
      updateCharCount(d.customMessage);
    }
    if (d.promoCode) {
      document.getElementById('promo-input').value = d.promoCode;
      const statusEl = document.getElementById('promo-status');
      statusEl.hidden = false;
      statusEl.className = 'promo-status';
      statusEl.textContent = 'Promo code applied! ₹0 ✦';
    }

    if (d.step === 5 && d.qrDataUrl && d.surpriseUrl) {
      document.getElementById('qr-image').src = d.qrDataUrl;
      document.getElementById('qr-to-name').textContent = state.toName;
      document.getElementById('qr-url-text').textContent = d.surpriseUrl;
      if (state.occasion) {
        document.getElementById('qr-occasion-badge').textContent = `🎉 ${state.occasion.toUpperCase()}`;
      }
      goToStep(5);
    } else if (d.step >= 2 && d.step <= 4 && d.occasion) {
      goToStep(d.step);
    }
  } catch (e) { /* ignore corrupt draft */ }
}

// ── Init ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  restoreDraft();
  loadOccasions();
  loadPaymentConfig();
  initUploadZone();
  initTextarea();

  document.getElementById('fromName').addEventListener('input', (e) => {
    state.fromName = e.target.value.trim();
    saveDraft();
  });
  document.getElementById('toName').addEventListener('input', (e) => {
    state.toName = e.target.value.trim();
    saveDraft();
  });
});

async function loadPaymentConfig() {
  try {
    const res = await fetch('/api/payment/config');
    if (!res.ok) return;
    paymentConfig = await res.json();
    updatePaymentUI();
  } catch { /* fallback to free mode */ }
}

function updatePaymentUI() {
  const box      = document.getElementById('payment-box');
  const priceEl  = document.getElementById('payment-price');
  const genText  = document.getElementById('generate-text');
  const promoRow = document.getElementById('promo-row');

  if (!paymentConfig.enabled) {
    box.hidden = true;
    genText.textContent = '✦ Seal & Generate QR';
    return;
  }

  box.hidden = false;
  promoRow.hidden = !paymentConfig.hasPromo;

  if (state.promoCode) {
    priceEl.textContent = 'FREE (₹0)';
    priceEl.classList.add('free');
    genText.textContent = '✦ Seal & Generate QR (Free)';
  } else {
    priceEl.textContent = `₹${paymentConfig.priceInr}`;
    priceEl.classList.remove('free');
    genText.textContent = `✦ Pay ₹${paymentConfig.priceInr} & Generate QR`;
  }
}

async function applyPromoCode() {
  const input    = document.getElementById('promo-input');
  const statusEl = document.getElementById('promo-status');
  const code     = input.value.trim();

  if (!code) {
    showToast('Please enter a promo code', 'error');
    return;
  }

  try {
    const res  = await fetch('/api/payment/verify-promo', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ promoCode: code }),
    });
    const data = await res.json();

    statusEl.hidden = false;
    if (res.ok && data.valid) {
      state.promoCode = code;
      statusEl.className   = 'promo-status';
      statusEl.textContent = data.message || 'Promo code applied! ₹0 ✦';
      updatePaymentUI();
      saveDraft();
      showToast('Promo code applied! 🎉', 'success');
    } else {
      state.promoCode = '';
      statusEl.className   = 'promo-status error';
      statusEl.textContent = data.error || 'Invalid promo code';
      updatePaymentUI();
      saveDraft();
    }
  } catch {
    showToast('Could not verify promo code', 'error');
  }
}

// ── Step navigation ──────────────────────────────────────────────
function goToStep(n) {
  state.step = n;
  document.querySelectorAll('.creator-step').forEach(el => el.classList.remove('active'));
  document.getElementById(`step-${n}`).classList.add('active');

  document.querySelectorAll('.step').forEach(el => {
    const s = parseInt(el.dataset.step);
    el.classList.toggle('active', s === n);
    el.classList.toggle('done',   s < n);
  });

  if (n <= 1) {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
  } else {
    saveDraft();
  }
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
      card.className = 'occasion-card' + (state.occasion === occ.key ? ' selected' : '');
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
  if (state.occasion !== key) {
    selectedPresets.clear();
    selectedReasons.clear();
    customReasons = [];
    renderCustomReasons();
  }
  state.occasion = key;
  saveDraft();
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
function validatePhotos() {
  if (state.photos.length === 0) {
    showToast('Please select at least 1 photograph', 'error');
    return;
  }
  goToStep(4);
}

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
async function loadPresetMessages() {
  if (!state.occasion) return;
  try {
    const res  = await fetch(`/api/messages/${state.occasion}`);
    const msgs = await res.json();
    const container = document.getElementById('preset-messages');
    container.innerHTML = '';

    msgs.forEach((msg) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-msg' + (selectedPresets.has(msg) ? ' chosen' : '');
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
        saveDraft();
      });
      container.appendChild(btn);
    });
  } catch (e) {
    console.warn('Could not load preset messages');
  }
}

// Override goToStep to also load messages & reasons when going to step 4
const _origGoToStep = goToStep;
window.goToStep = function(n) {
  _origGoToStep(n);
  if (n === 4) {
    loadPresetMessages();
    loadPresetReasons();
  }
};

function getTotalReasonsCount() {
  return selectedReasons.size + customReasons.length;
}

function updateReasonsCount() {
  const el = document.getElementById('reasons-count');
  if (!el) return;
  const n = getTotalReasonsCount();
  el.textContent = n === 0
    ? '0 / 5 selected (leave empty for defaults)'
    : `${n} / 5 reasons selected (only these ${n} will appear)`;
}

async function loadPresetReasons() {
  if (!state.occasion) return;
  try {
    const res  = await fetch(`/api/reasons/${state.occasion}`);
    if (!res.ok) return;
    const list = await res.json();
    const container = document.getElementById('preset-reasons');
    container.innerHTML = '';

    list.forEach((reason) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-msg' + (selectedReasons.has(reason) ? ' chosen' : '');
      btn.innerHTML = `<span class="preset-check">✦</span><span class="preset-text"></span>`;
      btn.querySelector('.preset-text').textContent = reason;

      btn.addEventListener('click', () => {
        if (selectedReasons.has(reason)) {
          selectedReasons.delete(reason);
          btn.classList.remove('chosen');
        } else {
          if (getTotalReasonsCount() >= 5) {
            showToast('Maximum 5 reasons allowed', 'error');
            return;
          }
          selectedReasons.add(reason);
          btn.classList.add('chosen');
        }
        updateReasonsCount();
        saveDraft();
      });
      container.appendChild(btn);
    });
    updateReasonsCount();
  } catch (e) {
    console.warn('Could not load preset reasons');
  }
}

function addCustomReason() {
  const input = document.getElementById('custom-reason-input');
  const val   = input.value.trim();
  if (!val) {
    showToast('Please type a reason first', 'error');
    return;
  }
  if (getTotalReasonsCount() >= 5) {
    showToast('Maximum 5 reasons allowed', 'error');
    return;
  }
  if (customReasons.includes(val) || selectedReasons.has(val)) {
    showToast('This reason is already added', 'error');
    return;
  }
  customReasons.push(val);
  input.value = '';
  renderCustomReasons();
  saveDraft();
}

function removeCustomReason(idx) {
  customReasons.splice(idx, 1);
  renderCustomReasons();
  saveDraft();
}

function renderCustomReasons() {
  const list = document.getElementById('custom-reasons-list');
  if (!list) return;
  list.innerHTML = '';
  customReasons.forEach((text, i) => {
    const chip = document.createElement('span');
    chip.className = 'reason-chip';
    const label = document.createElement('span');
    label.textContent = text;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '✕';
    rm.setAttribute('aria-label', 'Remove reason');
    rm.addEventListener('click', () => removeCustomReason(i));
    chip.append(label, rm);
    list.appendChild(chip);
  });
  updateReasonsCount();
}

function initTextarea() {
  const ta = document.getElementById('custom-message');
  ta.addEventListener('input', () => {
    updateCharCount(ta.value);
    saveDraft();
  });
  const reasonInput = document.getElementById('custom-reason-input');
  if (reasonInput) {
    reasonInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCustomReason();
      }
    });
  }
}

function updateCharCount(val) {
  document.getElementById('char-count').textContent = `${val.length} / 600`;
}

// ── STEP 5: Generate & QR ─────────────────────────────────────────
async function submitSurprise(paymentData = null) {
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
    const chosenReasons = [...selectedReasons, ...customReasons].slice(0, 5);
    if (chosenReasons.length > 0) {
      formData.append('reasons', JSON.stringify(chosenReasons));
    }
    if (state.promoCode) formData.append('promoCode', state.promoCode);
    if (paymentData) {
      formData.append('razorpay_order_id',   paymentData.razorpay_order_id);
      formData.append('razorpay_payment_id', paymentData.razorpay_payment_id);
      formData.append('razorpay_signature',  paymentData.razorpay_signature);
    }
    state.photos.forEach(file => formData.append('images', file));

    const res  = await fetch('/api/create', { method: 'POST', body: formData });
    const raw  = await res.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(`Server error (${res.status})`);
    }

    if (!res.ok) throw new Error(data.error || 'Server error');

    state.qrDataUrl   = data.qrCode;
    state.surpriseUrl = data.surpriseUrl;
    state.paymentData = null;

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

async function generateSurprise() {
  if (state.photos.length === 0) {
    showToast('Please select at least 1 photograph first', 'error');
    goToStep(3);
    return;
  }

  const customMsg = document.getElementById('custom-message').value.trim();
  const parts     = [...selectedPresets];
  if (customMsg) parts.push(customMsg);
  const finalMsg  = parts.join('\n\n');

  if (!finalMsg) {
    showToast('Please select at least one note or write a message', 'error');
    return;
  }
  state.message = finalMsg;

  // Free mode, valid owner promo code, or already-paid retry -> create directly
  if (!paymentConfig.enabled || state.promoCode) {
    await submitSurprise();
    return;
  }
  if (state.paymentData) {
    await submitSurprise(state.paymentData);
    return;
  }

  // Otherwise open Razorpay Checkout
  if (typeof Razorpay === 'undefined') {
    showToast('Payment SDK failed to load. Please refresh.', 'error');
    return;
  }

  try {
    const orderRes  = await fetch('/api/payment/create-order', { method: 'POST' });
    const orderData = await orderRes.json();
    if (!orderRes.ok) throw new Error(orderData.error || 'Could not start payment');

    const rzp = new Razorpay({
      key:         orderData.keyId,
      amount:      orderData.amount,
      currency:    orderData.currency,
      name:        'WishWave',
      description: `Private Keepsake QR for ${state.toName}`,
      order_id:    orderData.orderId,
      prefill:     { name: state.fromName },
      theme:       { color: '#b07f20' },
      handler: (response) => {
        state.paymentData = response;
        saveDraft();
        submitSurprise(response);
      },
      modal: {
        ondismiss: () => showToast('Payment cancelled', 'error'),
      },
    });
    rzp.open();
  } catch (err) {
    showToast(err.message || 'Payment error', 'error');
  }
}

// ── QR Actions ────────────────────────────────────────────────────
let restartTimer = null;
function completeAndRestartSession(delayMs = 1600) {
  try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    createNew();
  }, delayMs);
}

function downloadQR() {
  const link = document.createElement('a');
  link.href     = state.qrDataUrl;
  link.download = `WishWave-${state.toName}-QR.png`;
  link.click();
  showToast('QR Code downloaded! Starting fresh... 📲', 'success');
  completeAndRestartSession();
}

function copyLink() {
  navigator.clipboard.writeText(state.surpriseUrl)
    .then(() => {
      const btn = document.getElementById('btn-copy');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
      showToast('Link copied! Starting fresh... 📋', 'success');
      completeAndRestartSession();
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
      showToast('Shared! Starting fresh... 📲', 'success');
      completeAndRestartSession();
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
    completeAndRestartSession();
  } catch (err) {
    if (err.name !== 'AbortError') {
      window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener');
      completeAndRestartSession();
    }
  }
}

function createNew() {
  // Reset state
  state.step        = 1;
  state.occasion    = null;
  state.fromName    = '';
  state.toName      = '';
  state.photos      = [];
  state.message     = '';
  state.qrDataUrl   = '';
  state.surpriseUrl = '';
  state.paymentData = null;

  try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}

  // Reset form fields
  selectedPresets.clear();
  selectedReasons.clear();
  customReasons = [];
  renderCustomReasons();
  state.promoCode = '';
  document.getElementById('promo-input').value = '';
  document.getElementById('promo-status').hidden = true;
  updatePaymentUI();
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
