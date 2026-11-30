import sqlite3
import os
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

DB_PATH = os.path.join(os.path.dirname(__file__), "sarita.db")

# Supabase PostgreSQL Integration
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")

supabase_client = None
if SUPABASE_URL and SUPABASE_KEY:
    try:
        from supabase import create_client
        supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
        print(f"Connected to Supabase PostgreSQL at: {SUPABASE_URL}")
    except Exception as e:
        print(f"Supabase init notice: {e}")

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Transactions (Udhaar / Jama / Cash Sale)
    c.execute('''CREATE TABLE IF NOT EXISTS transactions
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  customer_name TEXT,
                  amount REAL,
                  type TEXT, -- 'UDHAAR' or 'JAMA'
                  notes TEXT,
                  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)''')

    # Inventory Table
    c.execute('''CREATE TABLE IF NOT EXISTS inventory
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  item_name TEXT UNIQUE,
                  quantity REAL,
                  unit TEXT,
                  low_stock_threshold REAL DEFAULT 10)''')

    # Customers Table
    c.execute('''CREATE TABLE IF NOT EXISTS customers
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  name TEXT UNIQUE,
                  phone TEXT,
                  total_balance REAL DEFAULT 0)''')

    # Seed default inventory if empty
    c.execute("SELECT COUNT(*) FROM inventory")
    if c.fetchone()[0] == 0:
        seed_inventory = [
            ('Sugar (चीनी)', 45.0, 'kg', 10.0),
            ('Aashirvaad Atta (आटा)', 12.0, 'kg', 15.0),
            ('Mustard Oil (सरसों तेल)', 8.0, 'L', 10.0),
            ('Tata Salt (नमक)', 30.0, 'packets', 10.0),
            ('Toor Dal (दाल)', 18.5, 'kg', 10.0),
            ('Milk (दूध)', 4.0, 'packets', 10.0),
            ('Maggi (मैगी)', 40.0, 'packets', 15.0),
            ('Tea Leaves (चाय पत्ती)', 9.0, 'kg', 5.0)
        ]
        c.executemany("INSERT OR IGNORE INTO inventory (item_name, quantity, unit, low_stock_threshold) VALUES (?, ?, ?, ?)", seed_inventory)
    
    # Seed sample customers
    c.execute("SELECT COUNT(*) FROM customers")
    if c.fetchone()[0] == 0:
        seed_customers = [
            ('Ramesh Kumar', '9876543210', 1250.0),
            ('Suresh Sharma', '9123456780', 450.0),
            ('Pooja Devi', '9988776655', 800.0)
        ]
        c.executemany("INSERT OR IGNORE INTO customers (name, phone, total_balance) VALUES (?, ?, ?)", seed_customers)

    conn.commit()
    conn.close()

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

# Helper function to sync transactions to Supabase whenever recorded
def sync_transaction_to_supabase(customer_name: str, amount: float, tx_type: str, notes: str = ""):
    if supabase_client:
        try:
            # Matches exact columns in your existing Supabase transactions table:
            # customer_name, amount, type
            data = {
                "customer_name": customer_name,
                "amount": float(amount),
                "type": tx_type
            }
            res = supabase_client.table("transactions").insert(data).execute()
            print(f"✅ Successfully synced to Supabase: {customer_name} ₹{amount} ({tx_type})")
        except Exception as e:
            print(f"Supabase sync notice: {e}")
