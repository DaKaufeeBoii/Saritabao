# 🎥 Saritabao (सरिताबाओ) - 3-Minute Demo Video Guide & Script
> **Hackathon Requirement:** Public or unlisted YouTube video, 3 minutes or less. Show your product working.

---

## 🎬 Video Recording Checklist (Before Hitting Record)
1. Start the app locally:
   ```bash
   cd saritabao-final-build/backend
   uvicorn main:app --port 3000
   ```
2. Open **http://localhost:3000** in Google Chrome or Microsoft Edge.
3. Turn on computer sound output so the screen recorder captures the **Paytm-style Hindi Soundbox TTS voice**.
4. Test microphone permissions in Chrome.

---

## ⏱️ Video Breakdown (Exact Timing: 2 Minutes 50 Seconds)

### [0:00 - 0:30] Introduction & The Kirana Problem
- **What to show on screen:** Open the Saritabao UI on [http://localhost:3000](http://localhost:3000). Show the clean dashboard with the prominent central microphone button and sample chips.
- **What to say (Voiceover):**
  > "Namaste! In India, over 13 million neighborhood Kirana stores power daily commerce. But shopkeepers are busy handling weighing scales, dusty grain bags, and long customer lines. They cannot stop to unlock a phone and type into complex keyboard apps.
  > Today we present **Saritabao** — a voice-first AI operating system built for the Scaler and Wispr Flow hackathon that lets shopkeepers manage credit, stock, and customer collections by simply speaking in everyday Hinglish."

---

### [0:30 - 1:15] Demo 1: Recording Credit (Udhaar) & Soundbox Feedback
- **What to show on screen:**
  - Click or hold the microphone button (or click the `"Ramesh bhai ne 500 ka udhaar liya"` chip).
  - Watch the live transcription appear.
  - Watch the transaction immediately appear in the Ledger table.
  - **Let the video record the Hindi TTS audio confirmation** from the computer speaker: *"Ramesh ka 500 rupaye udhaar darj kiya gaya. Kul baki..."*
- **What to say (Voiceover):**
  > "Watch what happens when a shopkeeper speaks naturally:
  > *'Ramesh bhai ne 500 ka udhaar liya.'*
  > Instantly, Saritabao’s pipeline captures the voice, extracts the customer name and credit amount, updates the customer balance, and plays a Paytm-style audio confirmation back in Hindi. The shopkeeper never touched a keyboard, and the psychological confirmation creates immediate trust."

---

### [1:15 - 1:55] Demo 2: Recording Payment (Jama) & WhatsApp UPI Reminders
- **What to show on screen:**
  - Click the microphone and say: *"Suresh ne 200 jama karwaya"* (or click the sample chip).
  - Show the Jama entry recorded in green.
  - Navigate to the **Customers / Grahak tab**.
  - Click the green **"Send WhatsApp"** reminder button on any customer with an outstanding balance.
  - Show the pre-filled WhatsApp message preview with the embedded `upi://pay` link.
- **What to say (Voiceover):**
  > "Now, when Suresh clears part of his balance, we just say: *'Suresh ne 200 jama karwaya'*. It records the deposit and deducts the balance.
  > And collecting unpaid credit is just one click away: clicking 'WhatsApp Reminder' generates a polite, personalized message with an automated NPCI UPI deep link, allowing customers to pay directly from their phone."

---

### [1:55 - 2:30] Demo 3: Voice Stock Check & Restock
- **What to show on screen:**
  - Switch to the **Inventory / Saman tab**.
  - Click the microphone and speak: *"Cheeni kitni bachi hai?"*
  - Watch the assistant highlight Sugar stock level.
  - Next, speak: *"Add 20kg atta"*.
  - Show the Atta quantity immediately update by +20kg with the low-stock alert status recalculating.
- **What to say (Voiceover):**
  > "Inventory management is just as effortless. Asking *'Cheeni kitni bachi hai?'* or *'Add 20kg atta'* instantly checks or restocks items without counting spreadsheets."

---

### [2:30 - 2:50] Architecture & Wrap-Up
- **What to show on screen:** Briefly show the terminal running `docker compose up` and the architecture diagram in the README.
- **What to say (Voiceover):**
  > "Under the hood, Saritabao is integrated with Wispr Flow's STT engine, with robust zero-downtime fallbacks to universal local speech recognition. It boots with a single `docker compose up` command on Port 3000 with zero required secret keys.
  > Saritabao brings voice technology where it matters most — empowering India's small businesses. Thank you!"

---

## 📤 Recommended YouTube Settings for Submission
- **Title:** `Saritabao - Voice-First AI Kirana Assistant | Scaler × Wispr Flow Hackathon`
- **Visibility:** `Unlisted` or `Public`
- **Description:**
  ```
  Submission for the Scaler × Wispr Flow Hackathon ("India Runs on Voice").
  GitHub Repo: https://github.com/DaKaufeeBoii/wispr-flow-scaler
  Built by: DaKaufeeBoii & Team
  ```
