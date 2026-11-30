/* ══════════════════════════════════════════════════════════════════
   surprise.js — WishWave Cosmic Luxury Interactive Keepsake
   Dedicated 8-screen flow + occasion-specific interactive themes
══════════════════════════════════════════════════════════════════ */

const uniqueId = location.pathname.split('/').pop();

// ── Occasion-specific interactive profiles ────────────────────────
const OCCASION_PROFILES = {
  birthday: {
    shape: 'balloon',
    itemIcon: '🎈',
    eyebrow: '5 BIRTHDAY WISHES',
    title: 'Pop the balloons 🎈',
    subtitle: '5 balloons. Each one holds a reason you\'re celebrated. Pop them all!',
    reasonsTitle: '5 Reasons We Celebrate You',
    nextBtn: 'View All 5 Reasons →',
  },
  apology: {
    shape: 'lantern',
    itemIcon: '🏮',
    eyebrow: '5 HEALING PROMISES',
    title: 'Light the lanterns 🕊️',
    subtitle: 'Tap each lantern to reveal a sincere promise from {from}',
    reasonsTitle: '5 Promises From the Heart',
    nextBtn: 'Read All 5 Promises →',
  },
  anniversary: {
    shape: 'orb',
    itemIcon: '💍',
    eyebrow: '5 GOLDEN MILESTONES',
    title: 'Unlock your milestones 💍',
    subtitle: '5 radiant orbs celebrating every moment with you',
    reasonsTitle: '5 Reasons Forever Feels Right',
    nextBtn: 'View All 5 Milestones →',
  },
  engagement: {
    shape: 'orb',
    itemIcon: '💎',
    eyebrow: '5 RADIANT WISHES',
    title: 'Unlock the diamonds 💎',
    subtitle: 'Tap each diamond to reveal a blessing for your forever',
    reasonsTitle: '5 Wishes For Forever',
    nextBtn: 'View All 5 Wishes →',
  },
  friendshipday: {
    shape: 'orb',
    itemIcon: '🌟',
    eyebrow: '5 FRIENDSHIP STARS',
    title: 'Light the stars 🌟',
    subtitle: '5 stars for a once-in-a-lifetime friend',
    reasonsTitle: '5 Reasons You\'re Irreplaceable',
    nextBtn: 'View All 5 Stars →',
  },
  missyou: {
    shape: 'orb',
    itemIcon: '🌙',
    eyebrow: '5 MOONLIGHT WISHES',
    title: 'Catch the moonlight 🌙',
    subtitle: '5 wishes sent across the distance by {from}',
    reasonsTitle: '5 Reasons You\'re Missed',
    nextBtn: 'View All 5 Wishes →',
  },
  confession: {
    shape: 'heart',
    itemIcon: '💌',
    eyebrow: '5 UNSAID TRUTHS',
    title: 'Unlock 5 confessions 💌',
    subtitle: '5 things {from} never had the courage to say out loud. Tap each one!',
    reasonsTitle: '5 Truths From {from}\'s Heart',
    nextBtn: 'Read All 5 Truths →',
  },
  romantic: {
    shape: 'heart',
    itemIcon: '💘',
    eyebrow: '5 LOVE NOTES',
    title: 'Unlock the hearts 💘',
    subtitle: '5 glowing hearts sealed by {from}. Tap each one to reveal!',
    reasonsTitle: '5 Reasons {from} Adores You',
    nextBtn: 'View All 5 Love Notes →',
  },
};

function getProfile(occasion) {
  if (OCCASION_PROFILES[occasion]) return OCCASION_PROFILES[occasion];
  const romanticKeys = ['valentines', 'roseday', 'kissday', 'hugday', 'proposeday', 'propose', 'loveyou'];
  if (romanticKeys.includes(occasion)) {
    const iconMap = { roseday: '🌹', kissday: '💋', hugday: '🤗', proposeday: '💍', propose: '💍' };
    return { ...OCCASION_PROFILES.romantic, itemIcon: iconMap[occasion] || '💘' };
  }
  return OCCASION_PROFILES.romantic;
}

const OCCASION_REASONS = {
  birthday: [
    'Your smile lights up every single room you walk into',
    'You turn ordinary days into unforgettable memories',
    'Your kindness & warmth inspire everyone around you',
    'Life is genuinely brighter just because you are in it',
    'This new year of your life is going to be your best yet',
  ],
  apology: [
    'You mean far too much to {from} to ever let pride win',
    'Your peace and happiness matter more than anything',
    'Every moment without your smile feels incomplete',
    '{from} truly values your heart and your patience',
    'Our bond is worth fixing, cherishing, and protecting',
  ],
  anniversary: [
    'Every year with you feels like a favorite chapter',
    'You are {from}\'s safest place and greatest adventure',
    'Even the smallest moments with you feel magical',
    'You\'ve made every high sweeter and every low lighter',
    'Here is to forever — and a thousand more memories',
  ],
  engagement: [
    'Two hearts choosing each other for a lifetime',
    'Your love story is everyone\'s favorite fairytale',
    'Every smile between you two glows with pure magic',
    'Together you make the most radiant team',
    'Forever begins right here, hand in hand',
  ],
  friendshipday: [
    'You show up even when no one else knows what to say',
    'With you, even silence feels warm and effortless',
    'Half of {from}\'s best memories start with you',
    'You celebrate {from}\'s wins like they are your own',
    'A friend like you is a once-in-a-lifetime blessing',
  ],
  missyou: [
    'Every quiet evening reminds {from} of your laugh',
    'Distance only proves how deeply you matter',
    'You are always the first thought in {from}\'s day',
    'Counting the moments until we\'re together again',
    'No matter the miles, you\'re right here in {from}\'s heart',
  ],
  confession: [
    'Every time your name pops up, {from} secretly smiles',
    '{from} notices all the little things about you that nobody else does',
    'Talking to you is easily the best part of {from}\'s day',
    '{from} tried to hide these feelings, but they only grew stronger',
    'Today, {from} is finally choosing honesty over fear',
  ],
  default: [
    'You are the very first thought on {from}\'s mind',
    'Your laugh is {from}\'s favorite sound in the world',
    'Every moment with you feels warm and unforgettable',
    'You make {from} feel truly seen and deeply loved',
    'There is nobody else {from} would rather cherish',
  ],
};

const CARD_PALETTE = [
  { main: '#ff5c8d', light: '#ff9ebb', dark: '#b82555', border: 'rgba(255, 92, 141, 0.58)', glow: 'rgba(255, 92, 141, 0.18)', pillBg: 'rgba(255, 92, 141, 0.16)', accent: '#ff8fb1', icon: '💘' },
  { main: '#f0b954', light: '#ffe39c', dark: '#a87114', border: 'rgba(240, 185, 84, 0.58)', glow: 'rgba(240, 185, 84, 0.18)', pillBg: 'rgba(240, 185, 84, 0.16)', accent: '#f5cb78', icon: '✨' },
  { main: '#a68eff', light: '#d0c2ff', dark: '#5e44c4', border: 'rgba(166, 142, 255, 0.58)', glow: 'rgba(166, 142, 255, 0.18)', pillBg: 'rgba(166, 142, 255, 0.16)', accent: '#c3b2ff', icon: '🌟' },
  { main: '#4cd9b8', light: '#9ff2de', dark: '#1c8f74', border: 'rgba(76, 217, 184, 0.55)', glow: 'rgba(76, 217, 184, 0.16)', pillBg: 'rgba(76, 217, 184, 0.16)', accent: '#7ce8cf', icon: '💫' },
  { main: '#f27b58', light: '#ffb8a1', dark: '#b34222', border: 'rgba(242, 123, 88, 0.58)', glow: 'rgba(242, 123, 88, 0.18)', pillBg: 'rgba(242, 123, 88, 0.16)', accent: '#ffa085', icon: '🥂' },
];

// ── Twinkling Stars Background ────────────────────────────────────
function initCosmosStars() {
  const container = document.getElementById('cosmos-stars');
  if (!container) return;
  for (let i = 0; i < 55; i++) {
    const star = document.createElement('span');
    star.className = 'cosmos-star';
    const size = 1.5 + Math.random() * 2.5;
    star.style.width  = `${size}px`;
    star.style.height = `${size}px`;
    star.style.left   = `${Math.random() * 100}%`;
    star.style.top    = `${Math.random() * 100}%`;
    star.style.setProperty('--dur', `${2.2 + Math.random() * 3.5}s`);
    star.style.setProperty('--delay', `${Math.random() * 3}s`);
    container.appendChild(star);
  }
}

// ── Screen management ─────────────────────────────────────────────
let currentScreen = 0;

function getScreens() {
  return [...document.querySelectorAll('.screen:not([hidden])')];
}

function showScreen(index) {
  const screens = getScreens();
  currentScreen = Math.max(0, Math.min(index, screens.length - 1));
  screens.forEach((s, i) => s.classList.toggle('active', i === currentScreen));
  document.getElementById('progress').textContent = `${currentScreen + 1} / ${screens.length}`;
  const backBtn = document.getElementById('nav-back');
  if (backBtn) backBtn.hidden = currentScreen === 0;
  try { sessionStorage.setItem('ww_screen_' + uniqueId, currentScreen); } catch (e) {}
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Sparkle / Confetti Burst ──────────────────────────────────────
function burstParticles(originEl, emojis = ['✦', '✨', '♥', '✧']) {
  const rect = originEl ? originEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ['#f0b954', '#ff5c8d', '#a68eff', '#4cd9b8', '#fff7e6'];

  for (let i = 0; i < 16; i++) {
    const p = document.createElement('span');
    p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.4;
    const dist  = 45 + Math.random() * 85;
    const tx    = Math.cos(angle) * dist;
    const ty    = Math.sin(angle) * dist;

    p.style.cssText = `
      position:fixed; left:${cx}px; top:${cy}px; pointer-events:none; z-index:1500;
      font-size:${12 + Math.random() * 12}px; color:${colors[i % colors.length]};
      transform:translate(-50%,-50%); opacity:1;
      transition: transform 0.7s cubic-bezier(0.22,1,0.36,1), opacity 0.7s ease;
    `;
    document.body.appendChild(p);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      p.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.6) rotate(${Math.random() * 180}deg)`;
      p.style.opacity   = '0';
    }));
    setTimeout(() => p.remove(), 750);
  }
}

// ── Heart / Emoji Rain (Finale) ───────────────────────────────────
let heartRainInterval = null;

function spawnHeart(emojis = ['✦', '✧', '♥', '✨']) {
  const heart = document.createElement('span');
  heart.textContent = emojis[Math.floor(Math.random() * emojis.length)];
  const size     = 16 + Math.random() * 22;
  const left     = Math.random() * 100;
  const duration = 2.0 + Math.random() * 2;
  const wobble   = (Math.random() - 0.5) * 70;
  const colors   = ['#f0b954', '#ff5c8d', '#ffe094', '#a68eff', '#fff9ed'];

  heart.style.cssText = `
    position:fixed; left:${left}vw; top:-36px; color:${colors[Math.floor(Math.random() * colors.length)]};
    font-size:${size}px; pointer-events:none; z-index:999; opacity:1;
    transition: transform ${duration}s linear, opacity ${duration}s ease-in;
  `;
  document.body.appendChild(heart);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    heart.style.transform = `translateY(${window.innerHeight + 60}px) translateX(${wobble}px) rotate(${Math.random() * 360}deg)`;
    heart.style.opacity   = '0';
  }));
  setTimeout(() => heart.remove(), (duration + 0.4) * 1000);
}

function startHeartRain(emojis) {
  if (heartRainInterval) return;
  for (let i = 0; i < 20; i++) setTimeout(() => spawnHeart(emojis), Math.random() * 750);
  heartRainInterval = setInterval(() => spawnHeart(emojis), 200);
}

// ── "No" button flee logic (runs inside dedicated Screen 7) ───────
function initFleeButton() {
  const btn = document.getElementById('maybe-button');
  if (!btn) return;

  function flee(clientX, clientY) {
    const container = btn.closest('.screen');
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();

    // Local coordinates inside .final-screen (position: relative)
    const pad  = 14;
    const minX = pad;
    const maxX = Math.max(pad, cRect.width - bRect.width - pad);
    const minY = 64; // stay clear of top-bar
    const maxY = Math.max(minY, cRect.height - bRect.height - pad);

    const bLocalCx = (bRect.left - cRect.left) + bRect.width / 2;
    const bLocalCy = (bRect.top - cRect.top) + bRect.height / 2;
    const pLocalX  = clientX - cRect.left;
    const pLocalY  = clientY - cRect.top;

    const dx = bLocalCx - pLocalX;
    const dy = bLocalCy - pLocalY;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;

    let nx = bLocalCx + (dx / dist) * 115 - bRect.width / 2;
    let ny = bLocalCy + (dy / dist) * 115 - bRect.height / 2;

    if (nx < minX || nx > maxX || ny < minY || ny > maxY) {
      nx = minX + Math.random() * (maxX - minX);
      ny = minY + Math.random() * (maxY - minY);
    }

    nx = Math.min(Math.max(nx, minX), maxX);
    ny = Math.min(Math.max(ny, minY), maxY);

    btn.style.position   = 'absolute';
    btn.style.left       = `${Math.round(nx)}px`;
    btn.style.top        = `${Math.round(ny)}px`;
    btn.style.margin     = '0';
    btn.style.zIndex     = '50';
    btn.style.transition = 'left 0.14s ease, top 0.14s ease';
  }

  btn.addEventListener('mousemove', e => flee(e.clientX, e.clientY));
  btn.addEventListener('touchstart', e => { e.preventDefault(); flee(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
}

// ── Bind Next Buttons ─────────────────────────────────────────────
function bindNextButtons() {
  document.querySelectorAll('.next').forEach(btn => {
    btn.addEventListener('click', () => showScreen(currentScreen + 1));
  });
}

// ── Screen 2 & 3: Occasion-Specific 5-Item Unlock + Reasons Stack ─
function initInteractiveUnlock(occasion, fromName, theme, customReasons = []) {
  const profile   = getProfile(occasion);
  const arena     = document.getElementById('interactive-arena');
  const liveToast = document.getElementById('live-reveal-toast');
  const stack     = document.getElementById('reasons-stack');
  const counterEl = document.getElementById('pop-counter');
  const nextBtn   = document.getElementById('unlock-next-btn');

  const rawDefaults = OCCASION_REASONS[occasion] || OCCASION_REASONS.default;
  const defaultReasons = rawDefaults.map(r => r.replace(/\{from\}/g, fromName));
  const userList = Array.isArray(customReasons) ? customReasons.filter(Boolean).slice(0, 5) : [];
  // Show ONLY the reasons the creator selected/added; use 5 defaults only if none were added
  const reasons = userList.length > 0 ? userList : defaultReasons.slice(0, 5);
  const count   = reasons.length;

  const replaceCount = (str) => str
    .replace(/\{from\}/g, fromName)
    .replace(/\b5\b/g, String(count));

  document.getElementById('s2-eyebrow').textContent  = replaceCount(profile.eyebrow);
  document.getElementById('s2-title').textContent    = replaceCount(profile.title);
  document.getElementById('s2-subtitle').textContent = replaceCount(profile.subtitle);
  document.getElementById('s3-title').textContent    = replaceCount(profile.reasonsTitle);
  nextBtn.textContent = replaceCount(profile.nextBtn);

  // Populate Screen 3's 5 glassmorphic cards cleanly
  reasons.forEach((reasonText, idx) => {
    const pal = CARD_PALETTE[idx % CARD_PALETTE.length];
    const card = document.createElement('div');
    card.className = 'reason-card';
    card.style.setProperty('--r-border', pal.border);
    card.style.setProperty('--r-glow', pal.glow);
    card.style.setProperty('--r-pill-bg', pal.pillBg);
    card.style.setProperty('--r-accent', pal.accent);
    card.style.animationDelay = `${idx * 0.08}s`;

    const content = document.createElement('div');
    content.className = 'reason-content';

    const badge = document.createElement('span');
    badge.className = 'reason-badge';
    badge.textContent = `REASON NO. ${idx + 1} ${profile.itemIcon}`;

    const text = document.createElement('p');
    text.className = 'reason-text';
    text.textContent = reasonText;

    const sparkle = document.createElement('span');
    sparkle.className = 'reason-sparkle';
    sparkle.textContent = pal.icon;

    content.append(badge, text);
    card.append(content, sparkle);
    stack.appendChild(card);
  });

  const storageKey = `ww_popped_${uniqueId}`;
  let poppedSet = new Set();
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) poppedSet = new Set(saved);
  } catch (e) {}

  function showLiveReveal(idx) {
    liveToast.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'live-reveal-card';
    box.textContent = `${profile.itemIcon} #${idx + 1}: ${reasons[idx]}`;
    liveToast.appendChild(box);
  }

  function updateUnlockProgress() {
    const unlocked = poppedSet.size;
    counterEl.textContent = `${unlocked} / ${reasons.length} unlocked`;
    if (unlocked >= reasons.length) {
      nextBtn.hidden = false;
      counterEl.textContent = `All ${reasons.length} unlocked ✨`;
    }
  }

  // Render remaining interactive items based on occasion shape
  reasons.forEach((_, idx) => {
    if (poppedSet.has(idx)) return;
    const pal = CARD_PALETTE[idx % CARD_PALETTE.length];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'unlock-item';
    btn.setAttribute('aria-label', `Unlock ${idx + 1}`);
    btn.style.setProperty('--fdur', `${2.6 + (idx % 3) * 0.45}s`);
    btn.style.setProperty('--fdelay', `${idx * 0.22}s`);

    const shapeEl = document.createElement('div');
    shapeEl.style.setProperty('--b-main', pal.main);
    shapeEl.style.setProperty('--b-light', pal.light);
    shapeEl.style.setProperty('--b-dark', pal.dark);

    if (profile.shape === 'balloon') {
      shapeEl.className = 'shape-balloon';
      const str = document.createElement('div');
      str.className = 'item-string';
      btn.append(shapeEl, str);
    } else if (profile.shape === 'heart') {
      shapeEl.className = 'shape-heart';
      shapeEl.textContent = profile.itemIcon;
      btn.appendChild(shapeEl);
    } else if (profile.shape === 'lantern') {
      shapeEl.className = 'shape-lantern';
      btn.appendChild(shapeEl);
    } else {
      shapeEl.className = 'shape-orb';
      shapeEl.textContent = profile.itemIcon;
      btn.appendChild(shapeEl);
    }

    btn.addEventListener('click', () => {
      if (poppedSet.has(idx)) return;
      poppedSet.add(idx);
      try { sessionStorage.setItem(storageKey, JSON.stringify([...poppedSet])); } catch (e) {}
      burstParticles(btn, theme.hearts || ['✦', '✨', profile.itemIcon]);
      btn.classList.add('popping');
      setTimeout(() => {
        btn.remove();
        showLiveReveal(idx);
        updateUnlockProgress();
      }, 220);
    });
    arena.appendChild(btn);
  });

  if (poppedSet.size > 0 && poppedSet.size < reasons.length) {
    showLiveReveal([...poppedSet].pop());
  }
  updateUnlockProgress();
}

// ── Build the page from API data ──────────────────────────────────
async function buildSurprise(data) {
  const { occasion, fromName, toName, message, images, theme } = data;
  const isBirthday = occasion === 'birthday';

  document.title = `${fromName} → ${toName} ✦`;
  document.getElementById('loading-emoji').textContent = theme.emoji || '✦';
  if (theme.accent) {
    document.documentElement.style.setProperty('--accent-glow', `${theme.accent}44`);
  }

  // ── SCREEN 0: Occasion Ritual Intro ───────────────────────────
  const candleWrap = document.getElementById('candle-wrap');
  const emblemWrap = document.getElementById('emblem-wrap');
  const flame      = document.getElementById('candle-flame');

  document.getElementById('s0-eyebrow').textContent  = `${(theme.label || 'SPECIAL').toUpperCase()} KEEPSAKE`;
  document.getElementById('s0-title').textContent    = isBirthday ? 'First things first 🎂' : `Hey, ${toName} ✦`;
  document.getElementById('s0-subtitle').textContent = isBirthday
    ? `Make a silent wish, ${toName}, and blow out the candle...`
    : `${fromName} crafted something deeply special for you...`;

  if (isBirthday) {
    candleWrap.hidden = false;
    emblemWrap.hidden = true;
    document.getElementById('s0-hint').textContent = 'Tap the flame to make a wish ✨';
  } else {
    candleWrap.hidden = true;
    emblemWrap.hidden = false;
    document.getElementById('s0-art').textContent  = theme.emoji || '✦';
    document.getElementById('s0-hint').textContent = `Tap to awaken your keepsake ${theme.emoji || '✨'}`;
  }

  const ritualStage = document.getElementById('ritual-stage');
  let ritualDone = false;
  function triggerRitual() {
    if (ritualDone) return;
    ritualDone = true;
    if (isBirthday && flame) flame.classList.add('blown');
    burstParticles(ritualStage, theme.hearts || ['✦', '✨', '♥']);
    setTimeout(() => showScreen(1), 520);
  }
  ritualStage.addEventListener('click', triggerRitual);
  ritualStage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') triggerRitual(); });

  // ── SCREEN 1: From + Occasion ─────────────────────────────────
  document.getElementById('from-badge').textContent  = `From ${fromName}`;
  document.getElementById('s1-art').textContent      = theme.emoji || '✦';
  document.getElementById('s1-title').textContent    = isBirthday
    ? `Happy Birthday, ${toName}!`
    : `${theme.label}, ${toName}`;
  document.getElementById('s1-subtitle').textContent = `${fromName} sealed a private experience just for you.`;

  // ── SCREEN 2 & 3: Interactive Unlock + Reasons Stack ──────────
  initInteractiveUnlock(occasion, fromName, theme, data.reasons || []);

  // ── SCREEN 4: Memories (if images exist) ──────────────────────
  if (images && images.length > 0) {
    const activeImg  = document.getElementById('memory-active-img');
    const counterEl  = document.getElementById('memory-counter');
    const thumbsEl   = document.getElementById('memory-thumbs');
    const prevBtn    = document.getElementById('memory-prev');
    const nextBtn    = document.getElementById('memory-next');
    const frameEl    = document.getElementById('memory-frame');

    const lightbox    = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lbPrev      = document.getElementById('lightbox-prev');
    const lbNext      = document.getElementById('lightbox-next');

    let activeIdx = 0;
    let autoTimer = null;

    function setPhoto(idx) {
      activeIdx = (idx + images.length) % images.length;
      const url = images[activeIdx].url;
      activeImg.style.animation = 'none';
      void activeImg.offsetWidth;
      activeImg.style.animation = '';
      activeImg.src = url;
      activeImg.alt = `Memory ${activeIdx + 1}`;
      if (!lightbox.hidden) lightboxImg.src = url;
      const pad = (n) => String(n).padStart(2, '0');
      counterEl.textContent = `${pad(activeIdx + 1)} / ${pad(images.length)}`;
      [...thumbsEl.children].forEach((t, i) => t.classList.toggle('active', i === activeIdx));
    }

    function startAutoPlay() {
      if (images.length <= 1) return;
      clearInterval(autoTimer);
      autoTimer = setInterval(() => setPhoto(activeIdx + 1), 3800);
    }

    if (images.length <= 1) {
      prevBtn.hidden = nextBtn.hidden = lbPrev.hidden = lbNext.hidden = thumbsEl.hidden = true;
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
        thumb.addEventListener('click', () => { setPhoto(i); startAutoPlay(); });
        thumbsEl.appendChild(thumb);
      });

      prevBtn.addEventListener('click', e => { e.stopPropagation(); setPhoto(activeIdx - 1); startAutoPlay(); });
      nextBtn.addEventListener('click', e => { e.stopPropagation(); setPhoto(activeIdx + 1); startAutoPlay(); });
      lbPrev.addEventListener('click', e => { e.stopPropagation(); setPhoto(activeIdx - 1); });
      lbNext.addEventListener('click', e => { e.stopPropagation(); setPhoto(activeIdx + 1); });

      let touchStartX = 0;
      frameEl.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
      frameEl.addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) { setPhoto(dx < 0 ? activeIdx + 1 : activeIdx - 1); startAutoPlay(); }
      }, { passive: true });
    }

    activeImg.addEventListener('click', () => {
      lightboxImg.src = images[activeIdx].url;
      lightbox.hidden = false;
      clearInterval(autoTimer);
    });
    document.getElementById('lightbox-close').addEventListener('click', () => { lightbox.hidden = true; startAutoPlay(); });
    lightbox.addEventListener('click', e => { if (e.target === lightbox) { lightbox.hidden = true; startAutoPlay(); } });

    setPhoto(0);
    startAutoPlay();
    document.getElementById('screen-4').removeAttribute('hidden');
  }

  // ── SCREEN 5: 3D Golden Envelope Reveal ───────────────────────
  document.getElementById('env-title').textContent        = `One last thing, ${toName}...`;
  document.getElementById('env-preview-icon').textContent = theme.emoji || '✦';
  document.getElementById('env-preview-to').textContent   = `Dear ${toName},`;

  const envStage = document.getElementById('envelope-stage');
  const env3d    = document.getElementById('envelope-3d');
  let envOpened  = false;
  function openEnvelope() {
    if (envOpened) return;
    envOpened = true;
    env3d.classList.add('opened');
    burstParticles(envStage, ['✦', '✨', '💛', theme.emoji || '💌']);
    setTimeout(() => showScreen(currentScreen + 1), 950);
  }
  envStage.addEventListener('click', openEnvelope);
  envStage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openEnvelope(); });

  // ── SCREEN 6: Dedicated Ruled Ivory Parchment Letter ──────────
  document.getElementById('letter-heart').textContent   = theme.emoji || '✦';
  document.getElementById('letter-dear').textContent    = `Dear ${toName},`;
  document.getElementById('letter-signoff').textContent = `— With love, ${fromName}`;

  const letterBody = document.getElementById('letter-body');
  const paras = message.split('\n').filter(Boolean);
  (paras.length ? paras : [message]).forEach((para, i) => {
    const p = document.createElement('p');
    p.textContent = para;
    p.style.animationDelay = `${i * 0.25}s`;
    letterBody.appendChild(p);
  });

  // ── SCREEN 7: Dedicated Interactive Finale ────────────────────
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

  const yesBtn = document.getElementById('yes-button');
  const noBtn  = document.getElementById('maybe-button');
  yesBtn.textContent = formatText(finalCfg.yesText);
  noBtn.textContent  = formatText(finalCfg.noText);

  yesBtn.addEventListener('click', () => {
    document.getElementById('final-message').textContent = formatText(finalCfg.yesReply);
    burstParticles(yesBtn, theme.hearts || ['✦', '✨', '♥']);
    startHeartRain(theme.hearts);
  });
  noBtn.addEventListener('click', () => {
    document.getElementById('final-message').textContent = formatText(finalCfg.noReply);
  });

  const backBtn = document.getElementById('nav-back');
  if (backBtn) backBtn.addEventListener('click', () => showScreen(currentScreen - 1));

  initFleeButton();
  bindNextButtons();

  const saved = parseInt(sessionStorage.getItem('ww_screen_' + uniqueId) || '0', 10);
  showScreen(isNaN(saved) ? 0 : saved);

  const loadEl = document.getElementById('loading-screen');
  loadEl.classList.add('fade-out');
  setTimeout(() => {
    loadEl.style.display = 'none';
    document.getElementById('story').removeAttribute('hidden');
  }, 600);
}

// ── Bootstrap ─────────────────────────────────────────────────────
(async () => {
  initCosmosStars();
  try {
    const res = await fetch(`/api/surprise/${uniqueId}`);
    if (!res.ok) throw new Error('not-found');
    const data = await res.json();
    await buildSurprise(data);
  } catch (err) {
    const loadEl = document.getElementById('loading-screen');
    loadEl.innerHTML = `
      <div style="text-align:center;color:#fff9ed;padding:24px">
        <div style="font-size:4rem">✦</div>
        <h2 style="font-family:'Playfair Display',serif;margin:16px 0 10px;font-weight:500">Surprise not found</h2>
        <p style="opacity:.8">This link may be invalid or expired.</p>
        <a href="/" style="display:inline-block;margin-top:20px;background:linear-gradient(135deg,#ffe094,#f0b954);color:#23121e;border-radius:40px;padding:12px 28px;font-weight:700;text-decoration:none">Create your own ✨</a>
      </div>
    `;
  }
})();
