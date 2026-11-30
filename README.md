# 🎙️ Saritabao (सरिताबाओ) - Voice-First AI Kirana Assistant
> **Built for Scaler × Wispr Flow Hackathon ("India Runs on Voice" - Small Business Track)**  
> **Submission Deadline:** 30 Nov 2026, 11:59 PM  
> **🌐 Live Interactive App:** **[https://dakaufeeboii.github.io/Saritabao/](https://dakaufeeboii.github.io/Saritabao/)**  
> **🐳 Docker Port:** `3000` (One-command run via Docker Compose)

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

## 🐳 How to Run with Docker (Recommended)

Saritabao is fully containerized. A multi-stage Docker build automatically compiles the React + Vite frontend and bundles it directly with the FastAPI backend, serving the entire application on **Port 3000**.

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (running on Windows, macOS, or Linux)
- [Docker Compose](https://docs.docker.com/compose/) (included by default with modern Docker installations)

---

### Step 1: Clone the Repository
```bash
git clone https://github.com/DaKaufeeBoii/Saritabao.git
cd Saritabao
```

---

### Step 2: Start the Application with One Command
Run the following command in your terminal:

```bash
docker compose up --build
```

*(Or `docker-compose up --build` on older compose setups)*

Docker will:
1. Build the React + Vite frontend inside a clean Node 20 environment.
2. Set up the Python 3.11 environment with `ffmpeg` audio processing tools and dependencies.
3. Bundle the static web app directly into FastAPI.
4. Launch the server on port **`3000`**.

---

### Step 3: Open in Browser
Open Google Chrome or Microsoft Edge and navigate to:
👉 **[http://localhost:3000](http://localhost:3000)**

You will see the complete Saritabao dashboard with the central microphone button, transaction ledger, inventory list, customer balances, and prompt chips.

---

### 🔑 Secret Keys & Environment Variables (Zero Setup Needed)
- **Zero Keys Required:** The container runs **out of the box without any `.env` file or API keys**. If keys are omitted, Saritabao runs on its built-in Universal Speech Engine + Local SQLite database and displays a friendly "Key not set" status.
- **Optional API Keys:** If you wish to enable the cloud Wispr Flow or Supabase integrations, copy `.env.example` to `.env`:
  ```bash
  cp .env.example .env
  ```
  Fill in your keys:
  ```env
  WISPR_API_KEY=your_wispr_api_key
  SUPABASE_URL=your_supabase_url
  SUPABASE_KEY=your_supabase_key
  ```
  Then re-run `docker compose up --build`.

---

### Stopping the Container
To stop the app:
```bash
docker compose down
```

---

## 💻 Running Locally Without Docker (Alternative)

If you prefer to run directly on your host machine:

### 1. Backend (FastAPI)
```bash
cd saritabao-final-build/backend
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On Linux/macOS:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
In a separate terminal:
```bash
cd saritabao-final-build/web-frontend
npm install
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** in Google Chrome or Edge.

---

## 🗣️ Sample Voice Prompts to Try
Hold the central blue microphone button (or click any of the quick prompt chips):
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
5. **Docker Setup**: `Dockerfile` + `docker-compose.yml` for 1-command startup on port 3000.
