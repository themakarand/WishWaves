require('dotenv').config();
const express     = require('express');
const mongoose    = require('mongoose');
const multer      = require('multer');
const cloudinary  = require('cloudinary').v2;
const crypto      = require('crypto');
const QRCode      = require('qrcode');
const cors        = require('cors');
const path        = require('path');
const fs          = require('fs');
const Razorpay    = require('razorpay');

// Simple unique ID generator (replaces nanoid)
function generateId(len = 10) {
  return crypto.randomBytes(len).toString('base64url').slice(0, len);
}

const app  = express();
const PORT = process.env.PORT || 3000;
app.set('trust proxy', 1);

/* ─────────────────────────── Middleware ─────────────────────────── */
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

/* ─────────────────────────── MongoDB ────────────────────────────── */
let lastMongoError = null;
const mongoUri = (process.env.MONGODB_URI || '').trim();
if (!mongoUri) {
  lastMongoError = 'MONGODB_URI is not set';
  console.error('❌ MONGODB_URI is not set in environment variables!');
} else {
  mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 })
    .then(() => {
      lastMongoError = null;
      console.log('✅ MongoDB connected');
    })
    .catch(err => {
      lastMongoError = err.message;
      console.error('❌ MongoDB error:', err.message);
    });
}

const SurpriseSchema = new mongoose.Schema({
  uniqueId:      { type: String, required: true, unique: true, index: true },
  occasion:      { type: String, required: true },
  fromName:      { type: String, required: true },
  toName:        { type: String, required: true },
  message:       { type: String, required: true },
  reasons:       [{ type: String }],
  images:        [{ url: String, publicId: String }],
  theme:         { type: Object },
  paymentStatus: { type: String, default: 'free' },
  paymentId:     { type: String, default: '' },
  viewCount:     { type: Number, default: 0 },
  createdAt:     { type: Date,   default: Date.now }
});

const Surprise = mongoose.model('Surprise', SurpriseSchema);

const UsedPromoSchema = new mongoose.Schema({
  code:       { type: String, required: true, unique: true, index: true },
  surpriseId: { type: String, default: '' },
  usedAt:     { type: Date,   default: Date.now },
});

const UsedPromo = mongoose.model('UsedPromo', UsedPromoSchema);

/* ─────────────────────────── Razorpay & Promo Config ────────────── */
const RAZORPAY_KEY_ID     = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const PRICE_INR           = Math.max(1, parseInt(process.env.PRICE_INR || '49', 10) || 49);

const parseCodeSet = (raw) => new Set(
  (raw || '').split(',').map(c => c.trim().toLowerCase()).filter(Boolean)
);
const ADMIN_PROMO_CODES    = parseCodeSet(process.env.ADMIN_PROMO_CODE);
const ONE_TIME_PROMO_CODES = parseCodeSet(process.env.ONE_TIME_PROMO_CODES);

async function checkPromoCode(code) {
  const clean = String(code || '').trim().toLowerCase();
  if (!clean) return { valid: false, error: 'Invalid promo code' };
  if (ADMIN_PROMO_CODES.has(clean)) {
    return { valid: true, type: 'admin', clean };
  }
  if (ONE_TIME_PROMO_CODES.has(clean)) {
    const alreadyUsed = await UsedPromo.findOne({ code: clean }).lean();
    if (alreadyUsed) {
      return { valid: false, error: 'This promo code has already been used' };
    }
    return { valid: true, type: 'onetime', clean };
  }
  return { valid: false, error: 'Invalid promo code' };
}

const paymentEnabled = Boolean(
  RAZORPAY_KEY_ID &&
  RAZORPAY_KEY_SECRET &&
  !RAZORPAY_KEY_ID.includes('your_') &&
  !RAZORPAY_KEY_SECRET.includes('your_')
);

const razorpayClient = paymentEnabled
  ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
  : null;

if (paymentEnabled) {
  console.log(`💳 Razorpay enabled (₹${PRICE_INR} per keepsake)`);
} else {
  console.log('🎁 Razorpay not configured — running in free mode');
}

/* ─────────────────────────── Image Storage (Cloudinary or Local) ── */
const CLOUD_NAME   = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const CLOUD_KEY    = (process.env.CLOUDINARY_API_KEY || '').trim();
const CLOUD_SECRET = (process.env.CLOUDINARY_API_SECRET || '').trim();

const hasCloudinary = Boolean(
  CLOUD_NAME &&
  CLOUD_KEY &&
  CLOUD_SECRET &&
  CLOUD_NAME !== 'your_cloud_name' &&
  CLOUD_KEY !== 'your_api_key' &&
  CLOUD_SECRET !== 'your_api_secret'
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name:  CLOUD_NAME,
    api_key:     CLOUD_KEY,
    api_secret:  CLOUD_SECRET,
  });
  console.log('☁️  Using Cloudinary for image uploads');
} else {
  console.log('📁 Cloudinary not configured — using local public/uploads/ for images');
}

// Always parse uploads in memory first so req.body never fails mid-stream
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB per image
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files allowed!'), false);
  },
});

function uploadBufferToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder:         'wishwave',
        resource_type:  'image',
        transformation: [{ width: 1200, quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => {
        if (err) return reject(err);
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(file.buffer);
  });
}

function saveBufferLocally(file) {
  const localUploadDir = path.join(__dirname, 'public', 'uploads');
  fs.mkdirSync(localUploadDir, { recursive: true });
  const ext      = path.extname(file.originalname) || '.jpg';
  const filename = `${Date.now()}-${generateId(8)}${ext}`;
  fs.writeFileSync(path.join(localUploadDir, filename), file.buffer);
  return { url: `/uploads/${filename}`, publicId: filename };
}

/* ─────────────────────────── Occasion Themes ────────────────────── */
const THEMES = {
  apology: {
    label:     'Apology',
    emoji:     '🕊️',
    gradient:  'linear-gradient(135deg, #f8f3fc 0%, #eadcf5 42%, #f9e6ec 78%, #fdf6ef 100%)',
    accent:    '#7c5295',
    cardBg:    'rgba(255, 255, 255, 0.72)',
    hearts:    ['✦', '🕊️', '✧', '🤍'],
    animation: 'float',
    final: {
      title:    'Will you forgive me?',
      yesText:  'Yes, I forgive you 🕊️',
      noText:   'Still upset...',
      yesReply: 'Thank you for forgiving me. {from} promises to cherish you always. 🕊️',
      noReply:  'Take all the time you need. {from} is genuinely sorry. 🤍',
    },
  },
  birthday: {
    label:     'Birthday',
    emoji:     '🎂',
    gradient:  'linear-gradient(135deg, #fff8ee 0%, #fae4c8 42%, #f7d9df 78%, #fdf5ea 100%)',
    accent:    '#b8892a',
    cardBg:    'rgba(255, 255, 255, 0.74)',
    hearts:    ['✦', '🥂', '✨', '✧'],
    animation: 'bounce',
    final: {
      title:    'Ready to celebrate?',
      yesText:  'Cheers to another year! 🥂',
      noText:   "Where's my gift? 😏",
      yesReply: 'Wishing you the brightest, happiest year ahead, {to}! 🥂✨',
      noReply:  'Your real surprise is on the way! Happy Birthday, {to}! 🎁',
    },
  },
  anniversary: {
    label:     'Anniversary',
    emoji:     '💞',
    gradient:  'linear-gradient(135deg, #fdf3f4 0%, #f5d4d8 42%, #f4e2cf 78%, #fbf6f2 100%)',
    accent:    '#a64b5b',
    cardBg:    'rgba(255, 255, 255, 0.74)',
    hearts:    ['✦', '💍', '🌹', '✧'],
    animation: 'pulse',
    final: {
      title:    "Here's to forever?",
      yesText:  'Always & Forever 💍',
      noText:   'More dates first 😉',
      yesReply: 'Every year with you is a blessing. Happy Anniversary! 💍✨',
      noReply:  'More coffee dates and adventures coming right up! 🌹',
    },
  },
  engagement: {
    label:     'Engagement',
    emoji:     '💎',
    gradient:  'linear-gradient(135deg, #f4f7fb 0%, #dfe8f5 42%, #f3eadc 78%, #faf8f4 100%)',
    accent:    '#9c7a3c',
    cardBg:    'rgba(255, 255, 255, 0.76)',
    hearts:    ['💎', '✦', '🥂', '✧'],
    animation: 'sparkle',
    final: {
      title:    'Forever starts now!',
      yesText:  'To a lifetime together! 💎',
      noText:   'Still pinching myself! ✨',
      yesReply: 'Congratulations on your beautiful engagement, {to}! 💎🥂',
      noReply:  'Take it all in — this magical chapter has just begun! ✨',
    },
  },
  valentines: {
    label:     "Valentine's Day",
    emoji:     '💝',
    gradient:  'linear-gradient(135deg, #fdf0f3 0%, #f7cfd9 42%, #f3dde6 78%, #fcf5f7 100%)',
    accent:    '#a83c56',
    cardBg:    'rgba(255, 255, 255, 0.72)',
    hearts:    ['🌹', '✦', '♥', '✧'],
    animation: 'heartbeat',
    final: {
      title:    'Will you be my Valentine?',
      yesText:  'Yes, forever yours 🌹',
      noText:   'Convince me more 😉',
      yesReply: "You just made {from}'s whole world brighter! Happy Valentine's Day! 🌹",
      noReply:  'Challenge accepted — {from} will never stop winning your heart! ♥',
    },
  },
  roseday: {
    label:     'Rose Day',
    emoji:     '🌹',
    gradient:  'linear-gradient(135deg, #fcf2f4 0%, #f4d2da 42%, #fae6df 78%, #fdf7f5 100%)',
    accent:    '#a3485a',
    cardBg:    'rgba(255, 255, 255, 0.72)',
    hearts:    ['🌹', '🥀', '✦', '✧'],
    animation: 'sway',
    final: {
      title:    'Accept this rose?',
      yesText:  "Yes, it's lovely 🌹",
      noText:   "Only if it's real! 🥀",
      yesReply: "Just like this rose, you bring grace to {from}'s life. 🌹",
      noReply:  'A real bouquet is waiting for you very soon! 💐',
    },
  },
  kissday: {
    label:     'Kiss Day',
    emoji:     '💋',
    gradient:  'linear-gradient(135deg, #fdf1f4 0%, #f2cad6 42%, #ebd7ea 78%, #fcf6f8 100%)',
    accent:    '#9e3b5c',
    cardBg:    'rgba(255, 255, 255, 0.72)',
    hearts:    ['💋', '✦', '♥', '✧'],
    animation: 'kiss',
    final: {
      title:    'Caught the sweet kiss?',
      yesText:  'Caught it! 💋',
      noText:   'Shy right now 🙈',
      yesReply: 'Signed, sealed, and delivered with love from {from}! 💋',
      noReply:  "Saving it just for you whenever you're ready! ♥",
    },
  },
  hugday: {
    label:     'Hug Day',
    emoji:     '🤗',
    gradient:  'linear-gradient(135deg, #fdf6ee 0%, #f5e1c8 42%, #f7e9dc 78%, #fefaf5 100%)',
    accent:    '#a6753b',
    cardBg:    'rgba(255, 255, 255, 0.74)',
    hearts:    ['✦', '🤍', '✨', '✧'],
    animation: 'hug',
    final: {
      title:    'Need a warm hug?',
      yesText:  'Sending one back! 🤍',
      noText:   'Only a tight one! 🤗',
      yesReply: 'Consider yourself wrapped in the warmest hug from {from}! ✨',
      noReply:  'Tightest bear hug reserved exclusively for you, {to}! 🤍',
    },
  },
  proposeday: {
    label:     'Propose Day',
    emoji:     '👑',
    gradient:  'linear-gradient(135deg, #f7f3fb 0%, #e7daf4 42%, #f6e4ea 78%, #fdf9f5 100%)',
    accent:    '#82589f',
    cardBg:    'rgba(255, 255, 255, 0.74)',
    hearts:    ['💍', '✦', '👑', '✧'],
    animation: 'float',
    final: {
      title:    'Will you be mine?',
      yesText:  'Yes, a thousand times! 👑',
      noText:   'Let me think... 💭',
      yesReply: 'This is the beginning of our forever. {from} is over the moon! 💍✨',
      noReply:  "{from} will wait patiently — you're worth every second. 👑",
    },
  },
  friendshipday: {
    label:     'Friendship Day',
    emoji:     '🤝',
    gradient:  'linear-gradient(135deg, #f2f9f7 0%, #d8ede8 42%, #eae4f2 78%, #f8fbfa 100%)',
    accent:    '#4b7f78',
    cardBg:    'rgba(255, 255, 255, 0.74)',
    hearts:    ['✦', '🥂', '✧', '✨'],
    animation: 'rainbow',
    final: {
      title:    'Besties for life?',
      yesText:  'Always & Forever! 🥂',
      noText:   'Treat me first! 🍕',
      yesReply: 'Cheers to endless laughs and unbreakable bonds! Happy Friendship Day! 🥂',
      noReply:  'Okay fine, {from} owes you a treat! 🍕✨',
    },
  },
  propose: {
    label:     'Propose',
    emoji:     '💍',
    gradient:  'linear-gradient(135deg, #fcf5f7 0%, #f3d8e2 42%, #efe3f5 78%, #fdf9f4 100%)',
    accent:    '#9c4a6b',
    cardBg:    'rgba(255, 255, 255, 0.75)',
    hearts:    ['💍', '✦', '♥', '✧'],
    animation: 'float',
    final: {
      title:    'Will you be mine forever?',
      yesText:  "Yes, I'm yours 💍",
      noText:   'Let me blush first 🙈',
      yesReply: 'You just made {from} the happiest person alive! Forever starts now. 💍✨',
      noReply:  '{from} is smiling and waiting right here for your yes! ♥',
    },
  },
  loveyou: {
    label:     'Love You',
    emoji:     '❤️',
    gradient:  'linear-gradient(135deg, #fef3f4 0%, #f8d2d7 42%, #f9e6d8 78%, #fdf8f4 100%)',
    accent:    '#b33951',
    cardBg:    'rgba(255, 255, 255, 0.74)',
    hearts:    ['❤️', '✦', '🌹', '✧'],
    animation: 'heartbeat',
    final: {
      title:    'Feel how much I love you?',
      yesText:  'I love you more ❤️',
      noText:   'Say it again! 😉',
      yesReply: 'Every beat of {from}\'s heart belongs to you, {to}. ❤️✨',
      noReply:  'I love you, I love you, I love you — now and always! 🌹',
    },
  },
  missyou: {
    label:     'Miss You',
    emoji:     '🌙',
    gradient:  'linear-gradient(135deg, #f3f5fc 0%, #dde2f4 42%, #eee2f0 78%, #faf8fc 100%)',
    accent:    '#5e6494',
    cardBg:    'rgba(255, 255, 255, 0.75)',
    hearts:    ['🌙', '✦', '🤍', '✧'],
    animation: 'float',
    final: {
      title:    'Can we meet soon?',
      yesText:  'Counting the moments 🌙',
      noText:   'I miss you more! 🤍',
      yesReply: 'Distance means nothing when {from} carries you in every thought. 🌙✨',
      noReply:  'Sending you a sky full of warmth until we meet again, {to}. 🤍',
    },
  },
  confession: {
    label:     'Confession',
    emoji:     '💌',
    gradient:  'linear-gradient(135deg, #fbf3f8 0%, #edd7ea 42%, #e6def5 78%, #faf6fc 100%)',
    accent:    '#8d4b7a',
    cardBg:    'rgba(255, 255, 255, 0.75)',
    hearts:    ['💌', '✦', '💓', '✧'],
    animation: 'float',
    final: {
      title:    'Now you know the truth...',
      yesText:  'I felt it too 💓',
      noText:   'Wait, really?! 😳',
      yesReply: '{from} waited so long to tell you this — thank you for listening with your heart! 💓✨',
      noReply:  'Yes, really! Every single word from {from} was 100% honest. 💌',
    },
  },
};

/* ─────────────────────────── Pre-written Messages ───────────────── */
const MESSAGES = {
  apology: [
    "I'm truly sorry for hurting you. You mean the world to me and I never wanted to cause you pain. Please forgive me. 💜",
    "Words feel small right now, but I am deeply sorry. I value you more than anything and I promise to do better. 🙏",
    "I messed up, and I own it completely. You deserve better and I'm committed to being that person for you. ✨",
  ],
  confession: [
    "I've been holding this in for a long time, and I finally found the courage to tell you — you mean so much more to me than I ever let on. 💌",
    "Every time you're around, my heart beats a little faster. I didn't want to keep wondering 'what if' anymore — I like you, truly and deeply. 💓",
    "Whether it's the way you smile or the calm I feel talking to you, you've quietly become my favourite part of every day. I just had to confess. ✨",
  ],
  birthday: [
    "Happy Birthday! 🎂 On this special day, I want you to know how incredibly lucky I am to have you in my life. May your day be as amazing as you are!",
    "Another year of you being absolutely wonderful! 🎉 Wishing you a birthday filled with joy, laughter, and all the things that make you smile!",
    "Hey birthday star! ⭐ You deserve the whole world today and every day. Hope this year brings you everything your heart desires!",
  ],
  anniversary: [
    "Happy Anniversary! 💍 Every moment with you has been a beautiful story. Here's to many more chapters together. ❤️",
    "One more year of choosing each other every single day. That's the most beautiful thing in the world. Happy Anniversary! 🌹",
    "They say time flies when you're having fun – I say time flies when you're with the right person. Happy Anniversary, my love! 💑",
  ],
  engagement: [
    "Congratulations on your engagement! 💎 Two hearts, one beautiful promise. Wishing you a lifetime of love and happiness together!",
    "Here's to the beginning of your forever! 👑 May your love story be extraordinary and your happiness endless. Congratulations!",
    "You said YES! 🥂 And the world just got a little more magical. Congratulations on your beautiful engagement!",
  ],
  valentines: [
    "Happy Valentine's Day! 💝 In a world full of people, my heart chose you, and it would choose you again and again.",
    "Every love song, every romantic movie, every poem – they all remind me of you. Happy Valentine's Day, my love! ❤️",
    "You are my favourite person in the world. Happy Valentine's Day! 💖 Thank you for making ordinary days extraordinary.",
  ],
  roseday: [
    "Happy Rose Day! 🌹 Just like a rose, you bring beauty and fragrance to my life every single day.",
    "If I had a rose for every reason I love you, I'd have a garden that stretches to forever. Happy Rose Day! 🥀",
    "This rose is for you – for your smile that brightens my world, for your heart that holds mine. Happy Rose Day! 💐",
  ],
  kissday: [
    "Happy Kiss Day! 💋 Some feelings can't be put into words, they can only be felt. This one's for you. ❤️",
    "A kiss says everything words can't. Happy Kiss Day, my love! 💄 You mean everything to me.",
    "Here's sending you the warmest virtual kiss! 💋 Happy Kiss Day – may love always find its way to you. 🌹",
  ],
  hugday: [
    "Happy Hug Day! 🤗 Sending you the biggest, warmest, tightest hug that lasts as long as you need. 💛",
    "Some days need hugs and today is one of them. 🧸 Happy Hug Day – you are loved more than you know!",
    "If I could teleport, I'd be there right now just to hug you. Happy Hug Day! 🤗 You mean so much to me. ☀️",
  ],
  proposeday: [
    "Happy Propose Day! 💍 I choose you – yesterday, today, and for all the days yet to come. Will you be mine? 💜",
    "My heart has only ever known one address – yours. 🌸 Happy Propose Day, the most special person in my world.",
    "From the moment I saw you, I knew. 🕊️ Happy Propose Day – you are the answer to every question my heart ever had. ✨",
  ],
  friendshipday: [
    "Happy Friendship Day! 🤝 Thank you for being the friend who makes life better just by being in it. 🌈",
    "Life is better, funnier, and infinitely more colourful because of you. 🎊 Happy Friendship Day, my wonderful friend!",
    "You're not just my friend – you're my chosen family. 💙 Happy Friendship Day! Here's to us and all our adventures. ✨",
  ],
  propose: [
    "From the moment you walked into my life, everything felt brighter. I don't just want moments with you — I want a lifetime. Will you be mine? 💍",
    "Every road in my heart leads straight to you. Today I'm asking with all my heart — will you hold my hand forever? ✨",
    "You are my calm, my joy, and my favourite person in the world. Let's turn our story into forever. 💍♥",
  ],
  loveyou: [
    "I just wanted to pause everything and remind you how deeply, endlessly, and unconditionally I love you. ❤️",
    "No matter how busy life gets, you are always my favourite thought, my safest place, and my whole heart. Love you endlessly! 🌹",
    "Loving you is the easiest and most beautiful thing I have ever done. Thank you for being mine. ❤️✨",
  ],
  missyou: [
    "Right now, all I can think about is you. Everything feels a little quieter when you're not around — I miss you so much. 🌙",
    "Counting down the hours until I get to see your smile again. Until then, know that you're on my mind every single moment. 🤍",
    "No distance can ever change how close you feel to my heart. Missing you a little extra today. 🌙✨",
  ],
};

/* ─────────────────────────── Pre-written 5-Reasons Suggestions ───── */
const REASONS = {
  apology: [
    "You mean far too much to me to ever let pride win",
    "Your peace and happiness matter more than anything",
    "Every moment without your smile feels incomplete",
    "I truly value your heart, your trust, and your patience",
    "Our bond is worth fixing, cherishing, and protecting",
    "I promise to listen better and never take you for granted",
  ],
  confession: [
    "Every time your name pops up, I secretly smile",
    "I notice all the little things about you that nobody else does",
    "Talking to you is easily the best part of my day",
    "I tried to hide these feelings, but they only grew stronger",
    "Today, I'm finally choosing honesty over fear",
    "You've quietly become my favourite person in the room",
  ],
  birthday: [
    "Your smile lights up every single room you walk into",
    "You turn ordinary days into unforgettable memories",
    "Your kindness & warmth inspire everyone around you",
    "Life is genuinely brighter just because you are in it",
    "This new year of your life is going to be your best yet",
    "You deserve every bit of love & celebration today",
  ],
  anniversary: [
    "Every year with you feels like my favourite chapter",
    "You are my safest place and my greatest adventure",
    "Even the smallest moments with you feel magical",
    "You've made every high sweeter and every low lighter",
    "Here is to forever — and a thousand more memories",
    "I would choose you all over again in every lifetime",
  ],
  engagement: [
    "Two hearts choosing each other for a lifetime",
    "Your love story is everyone's favourite fairytale",
    "Every smile between you two glows with pure magic",
    "Together you make the most radiant team",
    "Forever begins right here, hand in hand",
    "Wishing you endless laughter and timeless love",
  ],
  valentines: [
    "You are the very first thought on my mind every morning",
    "Your laugh is my favourite sound in the entire world",
    "With you, every ordinary day feels like Valentine's Day",
    "You make me feel truly seen, understood, and loved",
    "There is nobody else I would rather do life with",
    "My heart feels completely at home with you",
  ],
  roseday: [
    "Just like a rose, you bring grace and beauty to my life",
    "Every little memory with you blooms brighter with time",
    "Your presence turns even dull days into spring",
    "You deserve a whole garden of happiness and warmth",
    "One rose could never express how much you mean to me",
    "Your smile is softer and brighter than any petal",
  ],
  kissday: [
    "Some feelings are too deep for words — only a kiss can say it",
    "Just thinking of you brings warmth to my whole day",
    "Every moment close to you feels like pure magic",
    "You're the reason my heart skips a beat every time",
    "Sending all my love, warmth, and affection your way",
    "Forever craving your smile and your closeness",
  ],
  hugday: [
    "A hug from you fixes even the hardest days instantly",
    "Your arms feel like the safest place in the world",
    "Whenever life gets heavy, you are my calm",
    "Sending you warmth that lingers long after today",
    "You always know how to make me feel comforted and loved",
    "Nobody gives warmer, more healing hugs than you",
  ],
  proposeday: [
    "From the moment I met you, my heart knew its home",
    "Every future I imagine has you right beside me",
    "I don't just want a moment with you — I want a lifetime",
    "You are the answer to every silent wish I ever made",
    "Loving you is the best decision my heart ever made",
    "Will you let me hold your hand through every season?",
  ],
  friendshipday: [
    "You show up even when no one else knows what to say",
    "With you, even silence feels warm and effortless",
    "Half of my best memories in life start with you",
    "You celebrate my wins like they are your own",
    "A friend like you is a once-in-a-lifetime blessing",
    "Thank you for always keeping it real and having my back",
  ],
  propose: [
    "You are my calm, my joy, and my favourite person",
    "Every road in my heart leads straight back to you",
    "Life feels richer, warmer, and brighter with you in it",
    "I want to build a thousand memories by your side",
    "Today I'm asking with all my heart — be mine forever",
    "Nothing compares to the magic we share together",
  ],
  loveyou: [
    "You are my favourite thought before I fall asleep",
    "Loving you is the easiest thing I have ever done",
    "Your happiness means the entire world to me",
    "Every heartbeat of mine quietly whispers your name",
    "Thank you for being my peace, my joy, and my love",
    "I love you more than yesterday, less than tomorrow",
  ],
  missyou: [
    "Every quiet evening reminds me of your laugh",
    "Distance only proves how deeply you matter to me",
    "You are always the first thought in my day",
    "Counting the moments until we're together again",
    "No matter the miles, you're right here in my heart",
    "Everything feels a little incomplete without you around",
  ],
};

/* ─────────────────────────── API Routes ─────────────────────────── */

// Health check (for debugging Render env/DB status)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mongoConnected: mongoose.connection.readyState === 1,
    mongoState:     mongoose.connection.readyState,
    mongoError:     lastMongoError,
    storage:        hasCloudinary ? 'cloudinary' : 'local',
  });
});

// Get all occasions
app.get('/api/occasions', (_req, res) => {
  const list = Object.entries(THEMES).map(([key, val]) => ({
    key,
    label:   val.label,
    emoji:   val.emoji,
    gradient: val.gradient,
  }));
  res.json(list);
});

// Get messages for an occasion
app.get('/api/messages/:occasion', (req, res) => {
  const msgs = MESSAGES[req.params.occasion];
  if (!msgs) return res.status(404).json({ error: 'Occasion not found' });
  res.json(msgs);
});

// Get 5-reason suggestions for an occasion
app.get('/api/reasons/:occasion', (req, res) => {
  const list = REASONS[req.params.occasion];
  if (!list) return res.status(404).json({ error: 'Occasion not found' });
  res.json(list);
});

// Lightweight in-memory rate limiter for /api/create (15 requests / 15 min per IP)
const createRateMap = new Map();
function createRateLimiter(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxRequests = 15;
  const timestamps = (createRateMap.get(ip) || []).filter(ts => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    return res.status(429).json({ error: 'Too many surprises created. Please wait a few minutes.' });
  }
  timestamps.push(now);
  createRateMap.set(ip, timestamps);
  next();
}

// Payment config for frontend
app.get('/api/payment/config', (_req, res) => {
  res.json({
    enabled:  paymentEnabled,
    keyId:    paymentEnabled ? RAZORPAY_KEY_ID : '',
    priceInr: PRICE_INR,
    hasPromo: ADMIN_PROMO_CODES.size > 0 || ONE_TIME_PROMO_CODES.size > 0,
  });
});

// Verify admin/owner or one-time promo code
app.post('/api/payment/verify-promo', async (req, res) => {
  try {
    const result = await checkPromoCode(req.body?.promoCode);
    if (result.valid) {
      return res.json({ valid: true, message: 'Promo code applied! ₹0 (Free) ✦' });
    }
    return res.status(400).json({ valid: false, error: result.error });
  } catch (err) {
    return res.status(500).json({ valid: false, error: 'Could not verify promo code' });
  }
});

// Create Razorpay order
app.post('/api/payment/create-order', async (_req, res) => {
  if (!razorpayClient) {
    return res.status(400).json({ error: 'Razorpay is not configured' });
  }
  try {
    const order = await razorpayClient.orders.create({
      amount:   PRICE_INR * 100, // paise
      currency: 'INR',
      receipt:  `ww_${Date.now()}_${generateId(4)}`,
    });
    return res.json({
      orderId:  order.id,
      amount:   order.amount,
      currency: order.currency,
      keyId:    RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('❌ Razorpay order error:', err);
    return res.status(500).json({ error: 'Could not start payment. Please try again.' });
  }
});

// Create a new surprise
app.post('/api/create', createRateLimiter, (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: 'Database is not connected yet. Please check MONGODB_URI and Atlas Network Access (0.0.0.0/0).',
    });
  }
  upload.array('images', 10)(req, res, async (uploadErr) => {
    if (uploadErr) {
      console.warn('⚠️ Upload warning (continuing without images):', uploadErr.message);
    }
    try {
      const {
        occasion,
        fromName,
        toName,
        message,
        reasons: rawReasons,
        promoCode,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      } = req.body;

      if (!occasion || !fromName || !toName || !message) {
        return res.status(400).json({ error: 'All fields are required' });
      }
      if (fromName.trim().length > 50 || toName.trim().length > 50) {
        return res.status(400).json({ error: 'Names must be 50 characters or fewer' });
      }
      if (message.trim().length > 2500) {
        return res.status(400).json({ error: 'Message is too long (max 2500 characters)' });
      }

      const theme = THEMES[occasion];
      if (!theme) return res.status(400).json({ error: 'Invalid occasion' });

      // Verify payment or promo code when Razorpay is enabled
      let paymentStatus = 'free';
      let paymentId     = '';
      let oneTimePromoToClaim = '';
      if (paymentEnabled) {
        const hasRzpParams = Boolean(razorpay_order_id && razorpay_payment_id && razorpay_signature);
        if (String(promoCode || '').trim() && !hasRzpParams) {
          const promoCheck = await checkPromoCode(promoCode);
          if (!promoCheck.valid) {
            return res.status(400).json({ error: promoCheck.error });
          }
          paymentStatus = 'promo';
          if (promoCheck.type === 'onetime') {
            oneTimePromoToClaim = promoCheck.clean;
          }
        } else {
          if (!hasRzpParams) {
            return res.status(402).json({ error: 'Payment is required to generate your QR' });
          }
          const expectedSig = crypto
            .createHmac('sha256', RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');
          if (expectedSig !== razorpay_signature) {
            return res.status(402).json({ error: 'Payment verification failed' });
          }
          paymentStatus = 'paid';
          paymentId     = razorpay_payment_id;
        }
      }

      let images = [];
      if (req.files && req.files.length > 0) {
        if (hasCloudinary) {
          const uploaded = await Promise.allSettled(req.files.map(uploadBufferToCloudinary));
          images = uploaded
            .filter(r => r.status === 'fulfilled')
            .map(r => r.value);
          const failed = uploaded.filter(r => r.status === 'rejected');
          if (failed.length > 0) {
            console.warn('⚠️ Some Cloudinary uploads failed:', failed[0].reason?.message);
          }
          if (images.length === 0 && failed.length > 0) {
            return res.status(502).json({
              error: `Photo upload failed (${failed[0].reason?.message || 'Cloudinary error'}). Please try again.`,
            });
          }
        } else {
          images = req.files.map(saveBufferLocally);
        }
      }

      const uniqueId = generateId(10);

      if (oneTimePromoToClaim) {
        try {
          await UsedPromo.create({ code: oneTimePromoToClaim, surpriseId: uniqueId });
        } catch (promoErr) {
          if (promoErr.code === 11000) {
            return res.status(400).json({ error: 'This promo code has already been used' });
          }
          throw promoErr;
        }
      }

      let parsedReasons = [];
      if (rawReasons) {
        try {
          const arr = typeof rawReasons === 'string' ? JSON.parse(rawReasons) : rawReasons;
          if (Array.isArray(arr)) {
            parsedReasons = arr
              .map(r => String(r || '').trim().slice(0, 160))
              .filter(Boolean)
              .slice(0, 5);
          }
        } catch { /* ignore invalid reasons JSON */ }
      }

      const surprise = new Surprise({
        uniqueId,
        occasion,
        fromName:  fromName.trim(),
        toName:    toName.trim(),
        message:   message.trim(),
        reasons:   parsedReasons,
        images,
        theme,
        paymentStatus,
        paymentId,
      });

      await surprise.save();

      const baseUrl     = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
      const surpriseUrl = `${baseUrl}/s/${uniqueId}`;

      const qrDataUrl = await QRCode.toDataURL(surpriseUrl, {
        width:               400,
        margin:              2,
        color: { dark: '#140e1c', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      });

      return res.json({ success: true, uniqueId, surpriseUrl, qrCode: qrDataUrl });

    } catch (err) {
      console.error('❌ Create error:', err);
      return res.status(500).json({ error: err.message || 'Server error. Please try again.' });
    }
  });
});

// Get surprise data by ID (for the template page)
app.get('/api/surprise/:id', async (req, res) => {
  try {
    const surprise = await Surprise.findOne({ uniqueId: req.params.id });
    if (!surprise) return res.status(404).json({ error: 'Surprise not found' });

    // Increment view count
    surprise.viewCount += 1;
    await surprise.save();

    const data = surprise.toObject();
    if (THEMES[data.occasion]) {
      data.theme = { ...data.theme, ...THEMES[data.occasion] };
    }

    res.json(data);
  } catch (err) {
    console.error('Get surprise error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/* ─────────────────────────── Page Routes ────────────────────────── */

// Surprise page (what the recipient sees)
app.get('/s/:id', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'template', 'surprise.html'));
});

// Creator pages
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ─────────────────────────── Global Error Handler ───────────────── */
app.use((err, _req, res, _next) => {
  console.error('❌ Unhandled error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

/* ─────────────────────────── Start Server ───────────────────────── */
app.listen(PORT, () => {
  console.log(`\n🌊 WishWave running at http://localhost:${PORT}\n`);
});
