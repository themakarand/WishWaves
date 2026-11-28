/* ══════════════════════════════════════════════════════════════════
   surprise.js  —  WishWave recipient experience
   Loaded on /s/:id  — fetches data and builds the story dynamically
══════════════════════════════════════════════════════════════════ */

// ── Grab the unique ID from URL ───────────────────────────────────
const uniqueId = location.pathname.split('/').pop();

// ── Screen management ─────────────────────────────────────────────
let currentScreen = 0;
let totalScreens  = 0;

function getScreens() {
  return [...document.querySelectorAll('.screen:not([hidden])')]
    .filter(s => !s.hasAttribute('hidden') || s.style.display !== 'none');
}

function showScreen(index) {
  const screens = getScreens();
  currentScreen = Math.max(0, Math.min(index, screens.length - 1));
  screens.forEach((s, i) => s.classList.toggle('active', i === currentScreen));
  document.getElementById('progress').textContent = `${currentScreen + 1} / ${screens.length}`;
  const backBtn = document.getElementById('nav-back');
  if (backBtn) backBtn.hidden = currentScreen === 0;
  // Save current screen so refresh restores position
  try { sessionStorage.setItem('ww_screen_' + uniqueId, currentScreen); } catch(e) {}
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Bind next buttons (re-called after DOM updates) ───────────────
function bindNextButtons() {
  document.querySelectorAll('.next').forEach(btn => {
    btn.replaceWith(btn.cloneNode(true)); // remove old listeners
  });
  document.querySelectorAll('.next').forEach(btn => {
    btn.addEventListener('click', () => showScreen(currentScreen + 1));
  });

  // Tap-anywhere on screens 0-2
  [0, 1, 2].forEach(i => {
    const screens = getScreens();
    if (!screens[i]) return;
    screens[i].addEventListener('click', e => {
      if (e.target.closest('button')) return;
      showScreen(i + 1);
    });
  });
}

// ── Heart rain ────────────────────────────────────────────────────
let heartRainInterval = null;

function spawnHeart(emojis = ['✦','✧','♥','✨']) {
  const heart = document.createElement('span');
  heart.textContent = emojis[Math.floor(Math.random() * emojis.length)];

  const size     = 14 + Math.random() * 22;
  const left     = Math.random() * 100;
  const duration = 2.0 + Math.random() * 2;
  const wobble   = (Math.random() - 0.5) * 60;
  const colors   = ['#f3d98b','#d4af37','#f7f3eb','#e5989b','#e0a96d'];
  const color    = colors[Math.floor(Math.random() * colors.length)];

  heart.style.cssText = `
    position:fixed; left:${left}vw; top:-36px; color:${color};
    font-size:${size}px; pointer-events:none; z-index:999; opacity:1;
    transition: transform ${duration}s linear, opacity ${duration}s ease-in;
  `;
  document.body.appendChild(heart);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    heart.style.transform = `translateY(${window.innerHeight + 60}px) translateX(${wobble}px) rotate(${Math.random()*360}deg)`;
    heart.style.opacity   = '0';
  }));
  setTimeout(() => heart.remove(), (duration + 0.4) * 1000);
}

function startHeartRain(emojis) {
  if (heartRainInterval) return;
  for (let i = 0; i < 18; i++) setTimeout(() => spawnHeart(emojis), Math.random() * 800);
  heartRainInterval = setInterval(() => spawnHeart(emojis), 220);
}

// ── "No" button flee logic ────────────────────────────────────────
function initFleeButton() {
  const btn = document.getElementById('maybe-button');
  if (!btn) return;

  function flee(clientX, clientY) {
    const container = btn.closest('.screen');
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    const halfW = bRect.width / 2, halfH = bRect.height / 2;
    const pad = 8;
    const minX = cRect.left + halfW + pad, maxX = cRect.right  - halfW - pad;
    const minY = cRect.top  + halfH + pad, maxY = cRect.bottom - halfH - pad;
    const bCx = bRect.left + halfW, bCy = bRect.top + halfH;
    const dx = bCx - clientX, dy = bCy - clientY;
    const dist = Math.sqrt(dx*dx + dy*dy) || 1;
    const step = 130;
    let nx = bCx + (dx/dist)*step, ny = bCy + (dy/dist)*step;
    if (nx < minX || nx > maxX || ny < minY || ny > maxY) {
      const rx = (clientX - cRect.left) / cRect.width;
      const ry = (clientY - cRect.top)  / cRect.height;
      nx = cRect.left + (rx < 0.5 ? 0.60 + Math.random()*0.25 : 0.15 + Math.random()*0.25) * cRect.width;
      ny = cRect.top  + (ry < 0.5 ? 0.60 + Math.random()*0.25 : 0.15 + Math.random()*0.25) * cRect.height;
    }
    nx = Math.min(Math.max(nx, minX), maxX);
    ny = Math.min(Math.max(ny, minY), maxY);
    btn.style.cssText = `position:absolute;left:${nx-cRect.left-halfW}px;top:${ny-cRect.top-halfH}px;margin:0;transition:left .12s ease,top .12s ease`;
  }

  btn.addEventListener('mousemove', e => flee(e.clientX, e.clientY));
  btn.addEventListener('touchstart', e => { e.preventDefault(); flee(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
  btn.addEventListener('touchmove',  e => { e.preventDefault(); flee(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
}

// ── Build the page from API data ──────────────────────────────────
async function buildSurprise(data) {
  const { occasion, fromName, toName, message, images, theme } = data;

  // Apply theme background
  document.body.style.background = theme.gradient;
  document.querySelector('.loading-screen').style.background = theme.gradient;

  // ── SCREEN 0: Intro ──────────────────────────────────────────
  document.getElementById('s0-title').textContent    = `Hey, ${toName}! ♡`;
  const s0Sub = document.getElementById('s0-subtitle');
  s0Sub.textContent = '';
  s0Sub.append(document.createTextNode(`${fromName} has something`), document.createElement('br'), document.createTextNode('special for you...'));
  document.getElementById('s0-art').textContent      = theme.emoji;
  document.getElementById('s0-hearts').textContent   = (theme.hearts || ['♡','✦','✧']).join('　');
  document.title = `${fromName} → ${toName} 💝`;

  // Update loading emoji
  document.getElementById('loading-emoji').textContent = theme.emoji;

  // ── SCREEN 1: From ───────────────────────────────────────────
  document.getElementById('from-badge').textContent  = fromName;
  const s1Title = document.getElementById('s1-title');
  s1Title.textContent = '';
  s1Title.append(document.createTextNode(fromName), document.createElement('br'), document.createTextNode('sent you this ♡'));

  // ── SCREEN 2: Occasion ───────────────────────────────────────
  document.getElementById('s2-art').textContent      = theme.emoji;
  document.getElementById('s2-title').textContent    = theme.label;
  document.getElementById('s2-subtitle').textContent = `A special message just for you, ${toName} ♡`;
  document.getElementById('s2-hearts').textContent   = (theme.hearts || ['✧','♡','✦']).join('　');

  // ── SCREEN 3: Letter ─────────────────────────────────────────
  document.getElementById('letter-dear').textContent  = `Dear ${toName},`;
  const signoffEl = document.getElementById('letter-signoff');
  signoffEl.textContent = '';
  signoffEl.append(document.createTextNode('With love,'), document.createElement('br'), document.createTextNode(`${fromName} ♡`));

  // Split message into paragraphs
  const letterBody = document.getElementById('letter-body');
  message.split('\n').filter(Boolean).forEach(para => {
    const p = document.createElement('p');
    p.textContent = para;
    letterBody.appendChild(p);
  });
  if (!letterBody.children.length) {
    const p = document.createElement('p');
    p.textContent = message;
    letterBody.appendChild(p);
  }

  // ── SCREEN 4: Memories (Interactive Polaroid Carousel) ────────
  if (images && images.length > 0) {
    const activeImg  = document.getElementById('memory-active-img');
    const counterEl  = document.getElementById('memory-counter');
    const thumbsEl   = document.getElementById('memory-thumbs');
    const prevBtn    = document.getElementById('memory-prev');
    const nextBtn    = document.getElementById('memory-next');
    const frameEl    = document.getElementById('memory-frame');

    const lightbox     = document.getElementById('lightbox');
    const lightboxImg  = document.getElementById('lightbox-img');
    const lbPrev       = document.getElementById('lightbox-prev');
    const lbNext       = document.getElementById('lightbox-next');

    let activeIdx = 0;
    let autoTimer = null;

    function setPhoto(idx) {
      activeIdx = (idx + images.length) % images.length;
      const url = images[activeIdx].url;

      // Re-trigger smooth fade animation
      activeImg.style.animation = 'none';
      void activeImg.offsetWidth;
      activeImg.style.animation = '';
      activeImg.src = url;
      activeImg.alt = `Memory ${activeIdx + 1}`;

      if (!lightbox.hidden) lightboxImg.src = url;

      const pad = (n) => String(n).padStart(2, '0');
      counterEl.textContent = `${pad(activeIdx + 1)} / ${pad(images.length)}`;

      [...thumbsEl.children].forEach((t, i) => {
        t.classList.toggle('active', i === activeIdx);
      });
    }

    function startAutoPlay() {
      if (images.length <= 1) return;
      clearInterval(autoTimer);
      autoTimer = setInterval(() => setPhoto(activeIdx + 1), 3800);
    }

    if (images.length <= 1) {
      prevBtn.hidden = true;
      nextBtn.hidden = true;
      lbPrev.hidden  = true;
      lbNext.hidden  = true;
      thumbsEl.hidden = true;
    } else {
      images.forEach((img, i) => {
        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'memory-thumb' + (i === 0 ? ' active' : '');
        const tImg = document.createElement('img');
        tImg.src = img.url;
        tImg.alt = `Thumbnail ${i + 1}`;
        tImg.loading = 'lazy';
        thumb.appendChild(tImg);
        thumb.addEventListener('click', () => {
          setPhoto(i);
          startAutoPlay();
        });
        thumbsEl.appendChild(thumb);
      });

      prevBtn.addEventListener('click', (e) => { e.stopPropagation(); setPhoto(activeIdx - 1); startAutoPlay(); });
      nextBtn.addEventListener('click', (e) => { e.stopPropagation(); setPhoto(activeIdx + 1); startAutoPlay(); });
      lbPrev.addEventListener('click', (e) => { e.stopPropagation(); setPhoto(activeIdx - 1); });
      lbNext.addEventListener('click', (e) => { e.stopPropagation(); setPhoto(activeIdx + 1); });

      // Touch swipe support on mobile
      let touchStartX = 0;
      frameEl.addEventListener('touchstart', (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
      frameEl.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) {
          setPhoto(dx < 0 ? activeIdx + 1 : activeIdx - 1);
          startAutoPlay();
        }
      }, { passive: true });
    }

    activeImg.addEventListener('click', () => {
      lightboxImg.src = images[activeIdx].url;
      lightbox.hidden = false;
      clearInterval(autoTimer);
    });

    document.getElementById('lightbox-close').addEventListener('click', () => {
      lightbox.hidden = true;
      startAutoPlay();
    });
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) {
        lightbox.hidden = true;
        startAutoPlay();
      }
    });

    setPhoto(0);
    startAutoPlay();

    document.getElementById('screen-4').removeAttribute('hidden');
    document.getElementById('memories-btn').removeAttribute('hidden');
    document.getElementById('skip-memories-btn').hidden = true;
  }

  // ── SCREEN 5: Final (occasion-specific) ──────────────────────
  const finalCfg = theme.final || {
    title:    `You are loved, ${toName} ♡`,
    yesText:  'I felt it ✦',
    noText:   'Still thinking...',
    yesReply: `${fromName} is so happy you felt it. You matter so much. ♡`,
    noReply:  `That's okay. Take your time. ${fromName} will always care about you. ♡`,
  };
  const formatText = (str) => str.replace(/\{from\}/g, fromName).replace(/\{to\}/g, toName);

  document.getElementById('final-art').textContent       = theme.emoji || '✦';
  document.getElementById('final-title').textContent     = formatText(finalCfg.title);
  document.getElementById('final-from-line').textContent = `— ${fromName}`;

  const backBtn = document.getElementById('nav-back');
  if (backBtn) {
    backBtn.addEventListener('click', () => showScreen(currentScreen - 1));
  }

  const yesBtn = document.getElementById('yes-button');
  const noBtn  = document.getElementById('maybe-button');
  yesBtn.textContent = formatText(finalCfg.yesText);
  noBtn.textContent  = formatText(finalCfg.noText);

  yesBtn.addEventListener('click', () => {
    document.getElementById('final-message').textContent = formatText(finalCfg.yesReply);
    startHeartRain(theme.hearts);
  });

  noBtn.addEventListener('click', () => {
    document.getElementById('final-message').textContent = formatText(finalCfg.noReply);
  });

  initFleeButton();
  bindNextButtons();
  // Restore last screen position after refresh
  const _saved = parseInt(sessionStorage.getItem('ww_screen_' + uniqueId) || '0', 10);
  showScreen(isNaN(_saved) ? 0 : _saved);

  // ── Fade out loading screen ───────────────────────────────────
  const loadEl = document.getElementById('loading-screen');
  loadEl.classList.add('fade-out');
  setTimeout(() => {
    loadEl.style.display = 'none';
    document.getElementById('story').removeAttribute('hidden');
  }, 650);
}

// ── Bootstrap ─────────────────────────────────────────────────────
(async () => {
  try {
    const res  = await fetch(`/api/surprise/${uniqueId}`);
    if (!res.ok) throw new Error('not-found');
    const data = await res.json();
    await buildSurprise(data);
  } catch (err) {
    const loadEl = document.getElementById('loading-screen');
    loadEl.innerHTML = `
      <div style="text-align:center;color:white;padding:24px">
        <div style="font-size:4rem">🌊</div>
        <h2 style="font-family:'Pacifico',cursive;margin:16px 0 10px;font-weight:400">Surprise not found</h2>
        <p style="font-weight:600;opacity:.85">This link may be invalid or expired.</p>
        <a href="/" style="display:inline-block;margin-top:20px;background:white;color:#7540bd;border-radius:40px;padding:12px 28px;font-weight:700;text-decoration:none">Create your own ✨</a>
      </div>
    `;
  }
})();
