# 💌WishWave

> Create magical surprise messages & share with a QR code scan!

## What it does

WishWave lets anyone create a beautiful personalized surprise page for any occasion — Apology, Birthday, Anniversary, Valentine's Day, Rose Day, and more. The creator gets a **unique QR code** which they can send to their person. When scanned, a stunning animated surprise page opens instantly!

---

## Occasions Supported

| Occasion | Emoji |
|----------|-------|
| Apology | 🙏 |
| Birthday | 🎂 |
| Anniversary | ❤️ |
| Engagement |  💍|
| Valentine's Day | 💝 |
| Rose Day | 🌹 |
| Kiss Day | 💋 |
| Hug Day | 🤗 |
| Propose Day | 💐 |
| Friendship Day | 🤝 |

---

## Setup (Free, Zero Cost)

### 1. MongoDB Atlas (Free Database)
1. Go to [mongodb.com/cloud/atlas](https://mongodb.com/cloud/atlas)
2. Create free account → Create free cluster
3. Get your connection string

### 2. Cloudinary (Free Image Storage)
1. Go to [cloudinary.com](https://cloudinary.com)
2. Create free account
3. Get your Cloud Name, API Key, API Secret

### 3. Configure Environment
```bash
cp .env.example .env
# Fill in your MongoDB URI and Cloudinary credentials
```

### 4. Run Locally
```bash
npm install
npm start
# Open http://localhost:3000
```

### 5. Deploy to Render (Free)
1. Push to GitHub
2. Go to [render.com](https://render.com) → New Web Service
3. Connect your GitHub repo
4. Set environment variables from `.env`
5. Done! 🎉

---

## How it works

```
Creator fills form
       ↓
Images uploaded to Cloudinary
       ↓
Data saved to MongoDB (unique 10-char ID)
       ↓
QR Code generated for unique URL
       ↓
Creator downloads & shares QR on WhatsApp
       ↓
Recipient scans QR → Surprise page opens! ✨
```

---

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: MongoDB Atlas (free)
- **Images**: Cloudinary (free, 25GB)
- **QR Code**: qrcode npm package
- **Frontend**: Vanilla HTML + CSS + JS (no frameworks)
- **Deploy**: Render.com (free)

---

Made with 💜 — WishWave
