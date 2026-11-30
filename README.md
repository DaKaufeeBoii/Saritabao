# 🎙️ Saritabao (सरिताबाओ) - Voice-First AI Kirana Assistant
> **Built for Scaler × Wispr Flow Hackathon ("India Runs on Voice" - Small Business Track)**  
> **Submission Deadline:** 30 Nov 2026, 11:59 PM  
> **🌐 Live Interactive App:** **[https://dakaufeeboii.github.io/wispr-flow-scaler/](https://dakaufeeboii.github.io/wispr-flow-scaler/)**  
> **🐳 Docker Port:** `3000` (via Docker Compose)

---

## 🌟 Why Saritabao?
Neighborhood Kirana stores (small retailers) across India operate in fast-paced, dusty, physical environments. Shopkeepers cannot pause to type into keyboard-based apps while handling weighing scales, counting cash, and attending queues of impatient customers.

**Saritabao** brings natural, voice-driven interaction to local retail commerce:
- **Speaks & Understands Hinglish/Hindi**: Natural conversational phrasing like *"Ramesh bhai ne 500 ka udhaar liya"* or *"Suresh ne 200 jama karwaya"*.
- **Integrated with Wispr Flow Voice Interface**: Architecture configured for Wispr Flow STT API with continuous fallback to local and browser Web Speech APIs.
- **Paytm-Style Soundbox Audio Feedback**: Speaks transaction confirmations back in Hindi using Text-to-Speech (TTS) (e.g., *"Ramesh ka 500 rupaye udhaar darj kiya gaya. Kul baki 1750 rupaye."*).
- **Automated WhatsApp Payment Reminders**: 1-click reminders sent to customers with direct UPI deep links (`upi://pay`).
- **Real-Time Kirana Stock Queries**: Instant check on low-stock items (*"Cheeni kitni bachi hai?"* or *"Add 20kg atta"*).
- **100% Zero-Secret Launch**: Starts immediately without requiring any paid API keys or secret environment variables.

---

## 🚀 One-Command Start (Docker Compose)

The entire application (React + Vite SPA frontend and FastAPI backend) is pre-configured to run on **Port 3000** with a single command:

```bash
docker compose up --build
```

Then open your browser at:
👉 **[http://localhost:3000](http://localhost:3000)**

*Note:* No `.env` file or secret keys are needed. If `WISPR_API_KEY` or `SUPABASE_KEY` are not set, the app runs on its built-in Universal Audio Engine + Local SQLite database and displays a friendly status.

---

## 💻 Local Development Setup (Without Docker)

### Option A: Unified Local Run (Port 3000)
1. Build the frontend:
   ```bash
   cd saritabao-final-build/web-frontend
   npm install
   npm run build
   cd ../..
   ```
2. Start the FastAPI backend (serves both API and the built frontend SPA):
   ```bash
   cd saritabao-final-build/backend
   pip install -r requirements.txt
   uvicorn main:app --port 3000
   ```
3. Open **http://localhost:3000** in your browser.

### Option B: Hot-Reloading Development Mode
1. **Backend**:
   ```bash
   cd saritabao-final-build/backend
   uvicorn main:app --reload --port 8000
   ```
2. **Frontend**:
   ```bash
   cd saritabao-final-build/web-frontend
   npm run dev
   ```
3. Open **http://localhost:5173** in Google Chrome or Edge.

---

## 🗣️ Sample Voice Prompts to Try
Hold the central blue microphone button (or click any of the prompt chips):
1. **Record Udhaar (Credit)**: `"Ramesh bhai ne 500 ka udhaar liya"`
2. **Record Payment (Jama)**: `"Suresh ne 200 rupaye jama kiye"`
3. **Check Stock**: `"Cheeni kitni bachi hai?"`
4. **Update Stock**: `"Add 20kg atta"`
5. **Daily Summary**: `"Aaj ka hisaab dikhao"`

---

## 🛠️ System Architecture & Dependencies
| Component | Primary Engine | Resilient Fallback |
| :--- | :--- | :--- |
| **Speech-to-Text** | Wispr Flow API (Whisper acoustic models) | Browser Web Speech API + Local Python Audio Pipeline (FFmpeg + 16kHz PCM WAV) |
| **Hinglish Intent Engine** | Rule-Based Slot Filling + Deterministic RegEx | Runs 100% offline with zero token fees |
| **Database** | Embedded SQLite (`sarita.db`) | Supabase PostgreSQL sync (when credentials provided) |
| **Audio Feedback** | Web Speech Synthesis API (Hindi/Hinglish TTS) | On-screen visual toast and soundbox drawer |
| **Payment Collections** | WhatsApp Web API (`wa.me`) + NPCI UPI Spec (`upi://pay`) | Manual ledger export |

---

## 📦 Hackathon Deliverables Included in this Repo
1. **Source Code**: >1,700 lines of original React, FastAPI, SQL, and NLP code.
2. **Pitch Deck**: `Saritabao_Pitch_Deck.pdf` (covering Problem/Solution, Audience & TAM/SAM, Architecture/Dependencies, and GTM Launch Plan).
3. **Demo Video Script**: `DEMO_VIDEO_SCRIPT.md` (3-minute step-by-step walkthrough script for YouTube).
4. **Environment Template**: `.env.example` with clear placeholder values.
