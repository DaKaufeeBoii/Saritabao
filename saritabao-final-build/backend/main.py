import os
import re
import io
import tempfile
import subprocess
import unicodedata
import sqlite3
import httpx
import speech_recognition as sr
from pydub import AudioSegment
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from database import init_db, get_db, sync_transaction_to_supabase

app = FastAPI(title="Saritabao - Kirana Voice Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

WISPR_API_KEY = os.getenv("WISPR_API_KEY", "")
WISPR_API_URL = "https://platform.wisprflow.ai/api/v1/transcribe"

class TextCommand(BaseModel):
    text: str

class TransactionCreate(BaseModel):
    customer_name: str
    amount: float
    type: str # 'UDHAAR' or 'JAMA'
    notes: Optional[str] = None

class StockUpdate(BaseModel):
    item_name: str
    quantity: float
    unit: Optional[str] = "kg"

@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": "Saritabao Kirana Voice Engine", "version": "2.0"}

import io
import tempfile
import subprocess
import speech_recognition as sr
from pydub import AudioSegment

# Wispr Flow / Universal Audio Speech-To-Text Recognition Endpoint
@app.post("/api/voice-upload")
async def handle_voice_upload(audio: UploadFile = File(...)):
    """Accepts recorded audio bytes from frontend MediaRecorder (webm/wav/ogg/mp4),
    safely converts to 16kHz mono PCM WAV via ffmpeg CLI, and transcribes using Wispr Flow or local engine."""
    contents = await audio.read()
    if not contents or len(contents) == 0:
        return {"status": "error", "message": "No audio data received"}
    
    print(f"Received audio upload: {len(contents)} bytes, filename={audio.filename}, content_type={audio.content_type}")

    # Write input bytes to temporary file
    in_ext = ".webm"
    if audio.filename and "." in audio.filename:
        in_ext = os.path.splitext(audio.filename)[1]
    
    wav_bytes = None
    with tempfile.NamedTemporaryFile(suffix=in_ext, delete=False) as in_file:
        in_file.write(contents)
        in_path = in_file.name

    out_path = in_path + "_converted.wav"

    try:
        # Run ffmpeg to convert any browser audio stream to clean 16kHz 16-bit mono PCM WAV
        cmd = [
            "ffmpeg", "-y", "-i", in_path,
            "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le",
            out_path
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if result.returncode == 0 and os.path.exists(out_path):
            with open(out_path, "rb") as f:
                wav_bytes = f.read()
            print(f"FFmpeg conversion succeeded: {len(wav_bytes)} WAV bytes")
        else:
            print("FFmpeg stderr:", result.stderr.decode("utf-8", errors="ignore")[-300:])
    except Exception as e:
        print(f"FFmpeg conversion exception: {e}")
    finally:
        # Clean up temp files
        try:
            if os.path.exists(in_path): os.remove(in_path)
            if os.path.exists(out_path): os.remove(out_path)
        except Exception:
            pass

    if not wav_bytes:
        # Fallback to direct raw content if already wav
        wav_bytes = contents

    # 1. Attempt Wispr Flow API if API key provided
    if WISPR_API_KEY and wav_bytes:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                headers = {"Authorization": f"Bearer {WISPR_API_KEY}"}
                files = {"file": ("recording.wav", wav_bytes, "audio/wav")}
                data = {
                    "language": ["hi", "en"],
                    "context": '{"app":"kirana_retail","dictionary_context":["udhaar","jama","khatabook","dukaan","atta","cheeni","daal"]}'
                }
                response = await client.post(WISPR_API_URL, headers=headers, files=files, data=data)
                if response.status_code == 200:
                    res_json = response.json()
                    transcription = res_json.get("text", "")
                    if transcription:
                        return await process_command_pipeline(transcription, provider="wispr-flow")
        except Exception as e:
            print(f"Wispr Flow API error: {e}")

    # 2. Universal Speech Recognition Engine
    recognizer = sr.Recognizer()
    transcription = ""
    try:
        audio_stream = io.BytesIO(wav_bytes)
        with sr.AudioFile(audio_stream) as source:
            recognizer.adjust_for_ambient_noise(source, duration=0.1)
            audio_data = recognizer.record(source)
            try:
                # Try Hindi / Hinglish first
                transcription = recognizer.recognize_google(audio_data, language="hi-IN")
            except Exception:
                try:
                    # Fallback to Indian English
                    transcription = recognizer.recognize_google(audio_data, language="en-IN")
                except Exception:
                    pass
    except Exception as e:
        print(f"Speech recognition decode error: {e}")

    if transcription:
        print(f"Recognized transcription: '{transcription}'")
        return await process_command_pipeline(transcription, provider="backend-stt")
    
    return {
        "status": "error",
        "message": "Aawaz saaf nahi sunai di (Could not recognize audio). Please speak closer to the mic."
    }

@app.post("/api/text-command")
async def handle_text_command(command: TextCommand):
    return await process_command_pipeline(command.text, provider="web-speech")

async def process_command_pipeline(text: str, provider: str = "web-speech"):
    if not text or not text.strip():
        return {"status": "error", "message": "Koi aawaz nahi sunai di (No speech detected)"}

    intent_data = parse_kirana_intent(text)
    conn = get_db()
    c = conn.cursor()
    
    result_data = {}
    system_message = ""
    soundbox_text = ""

    intent = intent_data["intent"]

    if intent == "RECORD_UDHAAR":
        cust = intent_data["customer"]
        amt = intent_data["amount"]
        c.execute("INSERT INTO transactions (customer_name, amount, type, notes) VALUES (?, ?, 'UDHAAR', ?)",
                  (cust, amt, text))
        tx_id = c.lastrowid
        
        # Update or create customer balance
        c.execute("SELECT total_balance FROM customers WHERE LOWER(name)=LOWER(?)", (cust,))
        cust_row = c.fetchone()
        if cust_row:
            new_bal = cust_row["total_balance"] + amt
            c.execute("UPDATE customers SET total_balance=? WHERE LOWER(name)=LOWER(?)", (new_bal, cust))
        else:
            new_bal = amt
            c.execute("INSERT INTO customers (name, total_balance) VALUES (?, ?)", (cust, new_bal))
            
        conn.commit()
        c.execute("SELECT * FROM transactions WHERE id=?", (tx_id,))
        row = c.fetchone()
        result_data = dict(row) if row else {"id": tx_id, "customer_name": cust, "amount": amt, "type": "UDHAAR"}
        system_message = f"✅ Recorded ₹{amt} Udhaar for {cust}. Total Due: ₹{new_bal}"
        soundbox_text = f"{cust} ka {int(amt)} rupaye udhaar darj kiya gaya. Kul baki {int(new_bal)} rupaye."
        sync_transaction_to_supabase(cust, amt, "UDHAAR", text)

    elif intent == "RECORD_JAMA":
        cust = intent_data["customer"]
        amt = intent_data["amount"]
        c.execute("INSERT INTO transactions (customer_name, amount, type, notes) VALUES (?, ?, 'JAMA', ?)",
                  (cust, amt, text))
        tx_id = c.lastrowid
        
        c.execute("SELECT total_balance FROM customers WHERE LOWER(name)=LOWER(?)", (cust,))
        cust_row = c.fetchone()
        new_bal = 0.0
        if cust_row:
            new_bal = max(0.0, cust_row["total_balance"] - amt)
            c.execute("UPDATE customers SET total_balance=? WHERE LOWER(name)=LOWER(?)", (new_bal, cust))
        else:
            c.execute("INSERT INTO customers (name, total_balance) VALUES (?, ?)", (cust, 0.0))
            
        conn.commit()
        c.execute("SELECT * FROM transactions WHERE id=?", (tx_id,))
        row = c.fetchone()
        result_data = dict(row) if row else {"id": tx_id, "customer_name": cust, "amount": amt, "type": "JAMA"}
        system_message = f"💰 Recorded ₹{amt} Jama (Payment) from {cust}. Remaining Balance: ₹{new_bal}"
        soundbox_text = f"{cust} se {int(amt)} rupaye jama prapt huye. Baki bacha {int(new_bal)} rupaye."
        sync_transaction_to_supabase(cust, amt, "JAMA", text)

    elif intent == "CHECK_INVENTORY":
        search_term = intent_data["item"]
        c.execute("SELECT * FROM inventory WHERE LOWER(item_name) LIKE LOWER(?)", (f"%{search_term}%",))
        row = c.fetchone()
        if row:
            result_data = dict(row)
            qty = row['quantity']
            unit = row['unit']
            name = row['item_name']
            low_alert = " ⚠️ Low Stock!" if qty <= row['low_stock_threshold'] else ""
            system_message = f"📦 {qty} {unit} of {name} in stock.{low_alert}"
            soundbox_text = f"{name} ka stock {int(qty) if qty.is_integer() else qty} {unit} bacha hai."
        else:
            system_message = f"❌ '{search_term}' inventory me nahi mila."
            soundbox_text = f"{search_term} stock me nahi mila."

    elif intent == "UPDATE_INVENTORY":
        item = intent_data["item"]
        qty = intent_data["quantity"]
        c.execute("SELECT * FROM inventory WHERE LOWER(item_name) LIKE LOWER(?)", (f"%{item}%",))
        row = c.fetchone()
        if row:
            new_qty = row["quantity"] + qty
            c.execute("UPDATE inventory SET quantity=? WHERE id=?", (new_qty, row["id"]))
            conn.commit()
            result_data = {"item_name": row["item_name"], "quantity": new_qty, "unit": row["unit"]}
            system_message = f"📦 Added {qty} {row['unit']} to {row['item_name']}. New Total: {new_qty} {row['unit']}"
            soundbox_text = f"{row['item_name']} me {qty} jod diya. Naya stock {new_qty} {row['unit']} hai."
        else:
            c.execute("INSERT INTO inventory (item_name, quantity, unit) VALUES (?, ?, 'kg')", (item.capitalize(), qty))
            conn.commit()
            result_data = {"item_name": item.capitalize(), "quantity": qty, "unit": "kg"}
            system_message = f"📦 Created new item '{item.capitalize()}' with {qty} kg stock."
            soundbox_text = f"Naya item {item} {qty} kilo darj kiya gaya."

    elif intent == "SUMMARY_REPORT":
        c.execute("SELECT SUM(CASE WHEN type='UDHAAR' THEN amount ELSE 0 END) as total_udhaar, SUM(CASE WHEN type='JAMA' THEN amount ELSE 0 END) as total_jama, COUNT(*) as count FROM transactions WHERE date(created_at) = date('now')")
        summary_row = dict(c.fetchone())
        total_u = summary_row['total_udhaar'] or 0
        total_j = summary_row['total_jama'] or 0
        system_message = f"📊 Today's Summary: ₹{total_u} Udhaar Given | ₹{total_j} Jama Received ({summary_row['count']} entries)"
        soundbox_text = f"Aaj kul udhaar {int(total_u)} rupaye aur jama {int(total_j)} rupaye hua."
        result_data = summary_row

    conn.close()

    return {
        "status": "success",
        "provider": provider,
        "transcription": text,
        "intent": intent,
        "message": system_message,
        "soundbox_text": soundbox_text,
        "data": result_data
    }

# Comprehensive Hindi / Hinglish number words dictionary
HINDI_NUMBER_WORDS = {
    'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'panch': 5, 'paanch': 5, 'chhe': 6, 'saat': 7, 'aath': 8, 'nau': 9, 'das': 10,
    'gyarah': 11, 'barah': 12, 'terah': 13, 'chaudah': 14, 'pandrah': 15, 'solah': 16, 'satrah': 17, 'atharah': 18, 'unnis': 19, 'bees': 20,
    'pachees': 25, 'tees': 30, 'paintis': 35, 'chalis': 40, 'pachas': 50, 'saath': 60, 'sattar': 70, 'assi': 80, 'nabbe': 90,
    'sau': 100, 'so': 100, 'hazaar': 1000, 'hazar': 1000, 'lakh': 100000,
    # Devanagari Hindi
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
    'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19, 'बीस': 20,
    'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90,
    'सौ': 100, 'हज़ार': 1000, 'हजार': 1000, 'लाख': 100000
}

def parse_spoken_amount(text: str) -> float:
    """Parses spoken Hindi/Hinglish/English numerals and fixes common STT concatenation errors
    (such as 'दो हज़ार पांच सौ' becoming '200500' or '2000 500' -> 2500)."""
    t = unicodedata.normalize('NFC', text.lower())

    # 1. Check for common STT concatenation bugs:
    # Pattern A: '2000 500' or '2000 50'
    m_split = re.search(r'\b([1-9]\d{0,1})000\s+([1-9]\d{1,2})\b', t)
    if m_split:
        return float(int(m_split.group(1)) * 1000 + int(m_split.group(2)))
        
    # Pattern B: '200500' (2000 + 500 glued together by STT engine)
    m_glued = re.search(r'\b([1-9]\d{0,1})00([1-9]\d{2})\b', t)
    if m_glued:
        thousands = int(m_glued.group(1)) * 1000
        hundreds = int(m_glued.group(2))
        return float(thousands + hundreds)

    # 2. Parse spoken Devanagari / Hinglish words (e.g. "दो हज़ार पांच सौ" -> 2500)
    words = re.split(r'\s+', t)
    total = 0
    current = 0
    matched_word = False

    for w in words:
        clean = w.strip(',.!?')
        val = HINDI_NUMBER_WORDS.get(clean)
        if val is None:
            clean_alt = clean.replace('ज़', 'ज').replace('ँ', 'ं')
            val = HINDI_NUMBER_WORDS.get(clean_alt)
        
        if val is not None:
            matched_word = True
            if val in [100, 1000, 100000]:
                if current == 0:
                    current = 1
                current *= val
                total += current
                current = 0
            else:
                current += val
        elif clean.isdigit():
            matched_word = True
            num_val = int(clean)
            if num_val in [100, 1000]:
                if current == 0: current = 1
                current *= num_val
                total += current
                current = 0
            else:
                current += num_val

    total += current
    if matched_word and total > 0:
        return float(total)

    # 3. Standard digits fallback
    numbers = re.findall(r'\d+(?:\.\d+)?', t)
    return float(numbers[0]) if numbers else 100.0

def parse_kirana_intent(text: str):
    """Robust regex & NLP intent parser handling Hinglish, Hindi keywords & English"""
    t = text.lower().strip()
    
    # 1. Summary Query
    if any(k in t for k in ["summary", "hisaab", "hisab", "report", "aaj ka hisab", "total udhaar", "total jama"]):
        return {"intent": "SUMMARY_REPORT"}
        
    # 2. Inventory Query vs Stock Update
    stock_query_keywords = ["kitna", "kitni", "stock", "bacha", "left", "inventory", "available", "hai kya"]
    stock_update_keywords = ["add", "jodo", "jod", "bhejo", "aaya", "aayi", "stock daalo", "maal aaya", "packet"]
    
    # Extract amount safely with Hindi number awareness
    amount = parse_spoken_amount(text)

    # Common items list
    items_map = {
        "sugar": "sugar", "cheeni": "sugar", "chini": "sugar", "sakkar": "sugar",
        "atta": "atta", "aashirvaad": "atta", "wheat": "atta",
        "oil": "oil", "tel": "oil", "sarson": "oil",
        "salt": "salt", "namak": "salt",
        "dal": "dal", "daal": "dal", "toor": "dal",
        "milk": "milk", "doodh": "milk",
        "maggi": "maggi", "noodles": "maggi",
        "tea": "tea", "chai": "tea", "patti": "tea",
        "rice": "rice", "chawal": "rice"
    }

    found_item = None
    for kw, normalized in items_map.items():
        if kw in t:
            found_item = normalized
            break

    # If stock update pattern (e.g. "add 20kg atta", "10 kilo cheeni aayi")
    if found_item and any(k in t for k in stock_update_keywords):
        return {"intent": "UPDATE_INVENTORY", "item": found_item, "quantity": amount}

    # If checking stock (e.g. "cheeni kitni bachi hai", "atta stock check")
    if found_item or any(k in t for k in stock_query_keywords):
        return {"intent": "CHECK_INVENTORY", "item": found_item or "sugar"}

    # 3. Jama (Payment received / credit cleared)
    jama_keywords = ["jama", "diye", "mil gaye", "received", "paid", "chukaya", "diya", "de gaya", "settled"]
    if any(k in t for k in jama_keywords):
        customer = extract_customer_name(t, jama_keywords)
        return {"intent": "RECORD_JAMA", "customer": customer, "amount": amount}

    # 4. Default: Record Udhaar (Credit given)
    udhaar_keywords = ["udhaar", "udhar", "baaki", "khate me", "khatabook", "likh lo", "likho", "liya", "le gaya"]
    customer = extract_customer_name(t, udhaar_keywords)
    return {"intent": "RECORD_UDHAAR", "customer": customer, "amount": amount}

def extract_customer_name(text: str, exclude_keywords: list):
    words = re.findall(r'[a-zA-Z]+', text)
    stopwords = {"ka", "ki", "ke", "ko", "ne", "me", "se", "pe", "par", "rupaye", "rs", "inr", "rupees", 
                 "karo", "kardo", "likho", "likh", "bhai", "ji", "uncle", "aunty", "the", "a", "an", "and"}
    stopwords.update(exclude_keywords)
    
    candidates = [w for w in words if w.lower() not in stopwords]
    if candidates:
        return candidates[0].capitalize()
    return "Customer"

@app.get("/api/transactions")
def get_transactions():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM transactions ORDER BY created_at DESC LIMIT 50")
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return {"transactions": rows}

@app.get("/api/inventory")
def get_inventory():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM inventory ORDER BY quantity ASC")
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return {"inventory": rows}

@app.get("/api/customers")
def get_customers():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM customers ORDER BY total_balance DESC")
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return {"customers": rows}

@app.get("/api/reminders/generate-whatsapp")
def generate_whatsapp_reminder(customer_id: int):
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM customers WHERE id=?", (customer_id,))
    cust = c.fetchone()
    conn.close()
    
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    name = cust["name"]
    amount = cust["total_balance"]
    phone = cust["phone"] or "919876543210"
    
    # UPI link & friendly Hindi message
    upi_link = f"upi://pay?pa=kirana@upi&pn=KiranaStore&am={amount}&cu=INR"
    message = (
        f"Namaste {name} ji, aapka Kirana Store pe ₹{int(amount)} ka baki hisaab baaki hai. "
        f"Kripya suvidhanusar UPI ya cash dwara bhugtan karein. "
        f"UPI Link: {upi_link} - Dhanyawaad!"
    )
    
    encoded_text = httpx.URL("", params={"text": message}).query.decode("utf-8").replace("text=", "")
    whatsapp_url = f"https://wa.me/{phone}?text={encoded_text}"
    
    return {
        "customer": name,
        "phone": phone,
        "amount": amount,
        "message": message,
        "whatsapp_url": whatsapp_url
    }

# Mount static files from frontend build for single-container / unified hosting
FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "web-frontend", "dist"))
if os.path.exists(FRONTEND_DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        file_path = os.path.join(FRONTEND_DIST, full_path)
        if full_path and os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))

