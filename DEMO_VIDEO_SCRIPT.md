# 🎥 Saritabao (सरिताबाओ) - 3-Minute Demo Video Script & Production Guide
> **Hackathon Requirement:** Public or unlisted YouTube video, strictly 3 minutes or less (180 seconds). Show the real product working end-to-end.

---

## 📋 Recording Checklist & Setup
1. **Launch the Web App:**
   ```bash
   cd saritabao-final-build/web-frontend
   npm run dev
   ```
   *(Or start Docker via `docker compose up --build`)*
2. **Open in Browser:** Open `http://localhost:3000` (or `https://saritabao.vercel.app`) in Google Chrome / Brave / Edge.
3. **Audio Settings:** Ensure system audio recording is enabled in OBS/Screen Recorder so the **Hindi Female Soundbox Voice** (*Swara / Kalpana*) is clearly recorded.
4. **Microphone:** Allow microphone permissions in browser. (You can speak commands live or use the on-screen sample chips/text inputs).
5. **Mobile View Demo (Optional/Split Screen):** Chrome DevTools Device Mode (Pixel 7 / iPhone) or physical phone to showcase the responsive `100dvh` docked UI.

---

## ⏱️ Video Breakdown (Total Duration: Exactly 3:00 / 180s)

```
0:00 ─── [0:25] Hook & Problem Statement
0:25 ─── [0:55] Bootup & Real-Time Dashboard (SQLite + Low Stock Alerts)
0:55 ─── [1:35] Demo 1: Spoken Daily Sales & Live Stock Queries
1:35 ─── [2:05] Demo 2: Multimodal Bill / Parchi Scanner (Qwen3.8-27B Vision)
2:05 ─── [2:35] Demo 3: Voice Udhaar (Credit) & Instant WhatsApp UPI Pay
2:35 ─── [3:00] Architecture, Tech Stack & Impact Wrap-Up
```

---

### 🎬 Scene 1: Hook & The Real Kirana Problem [0:00 - 0:25] (25 seconds)
- **Visuals / Action on Screen:**
  - Start on a real Kirana context or full-screen title card: **"Saritabao — Voice-First AI Kirana Operating System"**.
  - Quick B-roll or photo of an Indian Kirana store: a busy shopkeeper with grain on his hands, a handwritten red *bahi-khata* ledger, and impatient customers.
  - Transition directly to the Saritabao web app on desktop & mobile side-by-side.
- **Voiceover / Script:**
  > *"Namaste! In India, over 13 million neighborhood Kirana stores drive $600 billion in daily commerce. But shopkeepers are busy weighing grains, cutting milk packets, and attending customers. They don't have the time or clean hands to type into complex smartphone keyboards or inventory apps.*
  > *Meet **Saritabao** — a zero-keyboard, voice-first AI assistant built on Next.js, SQLite, and Groq's high-speed Whisper and Qwen models that runs entirely on natural spoken Hinglish."*

---

### 🎬 Scene 2: Branded Bootup & Live SQLite Dashboard [0:25 - 0:55] (30 seconds)
- **Visuals / Action on Screen:**
  - Click **"Replay Bootup Now"** (or refresh page).
  - Show the smooth 3.4-second stepped brand bootup:
    - `सरिताबाओ` logo spinning & glowing.
    - Progress ticks: `Loading Kirana Catalog... (15%)` → `Initializing SQLite DB... (40%)` → `Connecting Groq Whisper & Qwen... (75%)` → `Ready! (100%)`.
  - Land on the home dashboard:
    - Point mouse to **Pending Udhaar card (₹3,200)**.
    - Point mouse to **Low Stock card (3 Items)**.
    - Point to the **Proactive Ticker Alert Banner**:
      > `🚨 Sugar only 2 packets left! Restock soon.` (Cycles to `Milk only 2 packets left!`).
- **Voiceover / Script:**
  > *"When the shopkeeper opens Saritabao in the morning, our 3.4-second smooth boot sequence spins up an embedded in-browser SQLite database and initializes the Groq AI engine.*
  > *Instantly, the shopkeeper sees critical store vitals: pending credit, today's sales, and an automated proactive alert ticker warning that Sugar and Amul Milk have dropped to just 2 packets left."*

---

### 🎬 Scene 3: Voice Daily Sales & Live Stock Queries [0:55 - 1:35] (40 seconds)
- **Visuals / Action on Screen:**
  - **Action 1:** Tap the central blue Mic button and speak (or click):
    > 🎙️ *"Kitna bikha hai?"* (Or *"Aaj ki bikri kitni hui?"*)
  - The live transcription pill pops: `"Kitna bikha hai?"`.
  - Qwen3.8 calls SQLite `get_sales_summary()`:
    - Display result box: **"Today's counter sales: ₹1,510 across 5 bills. Top sellers: Sugar (12 units), Parle-G (8 packets). Pending Udhaar: ₹3,200."**
    - **Hear the Hindi Female Soundbox Voice**:
      > 🔊 *"Aaj kul ₹1,510 ki counter bikri hui hai, aur ₹3,200 ka udhaar baaki hai."*
  - **Action 2:** Tap the Mic again and speak:
    > 🎙️ *"Cheeni kitna quantity bacha hai?"*
  - Transcription appears. Qwen queries SQLite `check_inventory("Sugar")`:
    - Result box pops: **"Sugar (चीनी): Only 2 packets remaining! (⚠️ Low Stock Alert)"**.
    - **Hindi Female Soundbox Voice**:
      > 🔊 *"Dhyan dein, Cheeni ke sirf 2 packet bache hain. Turant order karein."*
- **Voiceover / Script:**
  > *"No more manual ledger calculations. Watch what happens when a shopkeeper simply asks: 'Kitna bikha hai?'*
  > *Groq Whisper transcribes the voice in 120 milliseconds. Qwen's function-calling executes a live SQL query on the sales table, summarising counter cash, top-selling items, and outstanding debt.*
  > *Next, asking 'Cheeni kitna quantity bacha hai?' immediately pulls the live inventory count from SQLite and warns the store owner via a familiar Paytm-style Hindi female soundbox voice."*

---

### 🎬 Scene 4: Multimodal Bill & Handwritten Parchi Scanning [1:35 - 2:05] (30 seconds)
- **Visuals / Action on Screen:**
  - Click the **Camera / Scan icon** next to the input bar.
  - Upload a photo of a handwritten grocery slip (*parchi*) or item invoice with items like:
    - *2x Tata Salt ₹56, 1x Toor Dal ₹140, 5x Parle-G ₹50*.
  - Show the scanning animation: `"Scanning parchi with Qwen3.8-27B Vision..."`.
  - Show the parsed breakdown in seconds:
    - Items extracted with quantities, calculated total (₹246), and an instant button: **"Record Bill & Deduct Stock"**.
  - Click confirm: SQLite automatically decrements the stock and logs the sale in the transaction ledger.
- **Voiceover / Script:**
  > *"Kirana stores deal with messy, handwritten supplier receipts and customer parchis daily.*
  > *With multimodal Qwen vision, the shopkeeper simply snaps a photo of a handwritten slip. The AI extracts items, counts, and prices with high accuracy, automatically updating stock and generating a digital bill in one tap."*

---

### 🎬 Scene 5: Voice Udhaar (Credit) & One-Click WhatsApp UPI [2:05 - 2:35] (30 seconds)
- **Visuals / Action on Screen:**
  - Tap the Mic and speak naturally in Hinglish:
    > 🎙️ *"Ramesh bhai ne 500 ka udhaar liya"*
  - Show the live transaction feed update instantly:
    - New red row: **Ramesh Kumar | UDHAAR | -₹500 | Balance: ₹1,500**.
    - **Hindi Female Soundbox Voice announces:**
      > 🔊 *"Ramesh bhai ka 500 rupaye udhaar darj kiya gaya. Kul baki: ₹1,500."*
  - Click on the **"Grahak (Customers)"** tab in the bottom navigation bar.
  - Find Ramesh Kumar and click the green **"WhatsApp Reminder"** button.
  - Show the generated preview modal containing a polite Hinglish message and an embedded NPCI `upi://pay` dynamic payment link.
- **Voiceover / Script:**
  > *"When a regular customer takes groceries on credit: 'Ramesh bhai ne 500 ka udhaar liya'.*
  > *Saritabao parses the customer name, amount, and intent, updates Ramesh's ledger balance, and announces the confirmation aloud in Hindi for mutual trust at the counter.*
  > *When it's time to collect, one tap on 'WhatsApp Reminder' drafts a polite personalized message with an automated UPI deep link, making customer repayment frictionless."*

---

### 🎬 Scene 6: Architecture, Portability & Wrap-Up [2:35 - 3:00] (25 seconds)
- **Visuals / Action on Screen:**
  - Switch to the architecture slide or GitHub repo view:
    - **Frontend:** Next.js 15 App Router + Tailwind CSS (`100dvh` responsive).
    - **Database:** Client-side embedded SQLite (`sql.js`) + optional Supabase cloud sync.
    - **Voice & AI Engine:** Groq Whisper-large-v3-turbo + Qwen3.8-27B multimodal function calling.
    - **Audio Feedback:** Web SpeechSynthesis with dedicated Hindi female voice auto-selection.
  - Show terminal: `docker compose up` running smoothly on port `3000`.
  - End on the Saritabao hero banner and Scaler × Wispr Flow hackathon logo.
- **Voiceover / Script:**
  > *"Under the hood, Saritabao runs on Next.js, an ultra-fast embedded SQLite database, Groq Whisper STT, and Qwen multimodal reasoning. It launches with a single `docker compose up` command on Port 3000 with zero local dependencies.*
  > *Saritabao empowers India's 13 million Kirana stores with the dignity of voice technology. Thank you!"*

---

## 🎙️ Spoken Script Cheatsheet (Quick Reference During Recording)

| Timestamp | Speaker Line / Cue | On-Screen Action |
|:---|:---|:---|
| **0:00 - 0:25** | *"Namaste! In India, over 13 million neighborhood Kirana stores drive $600 billion in commerce..."* | Show problem context + Saritabao clean UI |
| **0:25 - 0:55** | *"When the shopkeeper opens Saritabao in the morning, our 3.4-second smooth boot sequence spins up..."* | Replay bootup sequence, show low stock alert ticker |
| **0:55 - 1:15** | *"Watch what happens when a shopkeeper asks: 'Kitna bikha hai?'..."* | Speak sales query -> show ₹1,510 sales card -> listen to Hindi voice |
| **1:15 - 1:35** | *"Next, asking: 'Cheeni kitna quantity bacha hai?'..."* | Speak stock query -> show 2 packets alert -> listen to warning |
| **1:35 - 2:05** | *"Kirana stores deal with messy handwritten parchis. With multimodal Qwen vision..."* | Upload handwritten slip -> auto-extract -> confirm stock deduct |
| **2:05 - 2:20** | *"'Ramesh bhai ne 500 ka udhaar liya'. Saritabao parses the credit..."* | Record udhaar -> show red entry -> hear Hindi confirmation |
| **2:20 - 2:35** | *"When collecting credit, one tap drafts a personalized WhatsApp message with UPI..."* | Open Grahak tab -> click WhatsApp reminder |
| **2:35 - 3:00** | *"Built on Next.js, SQLite, Groq Whisper and Qwen. Runs in one docker command..."* | Show architecture, Docker terminal, closing thanks |

---

## 💡 Pro Tips for a Winning 3-Minute Hackathon Video
1. **Pacing is Key:** Don't pause between voice commands. Have your sample bill image ready on your desktop before recording.
2. **Audio Levels:** Keep your voiceover at -6dB and ensure the browser's Hindi Soundbox speech is audible (approx -12dB).
3. **Show Real-Time Speed:** Highlight that Groq Whisper returns results in sub-200ms.
4. **Resolution:** Record at 1080p (1920x1080) at 60fps.
