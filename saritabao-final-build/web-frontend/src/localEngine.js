// Client-Side Fallback Engine for GitHub Pages & Static Hosting
// Provides 100% full interactive operation even when no backend server is available.

const INITIAL_INVENTORY = [
  { id: 1, item_name: 'Sugar (चीनी)', quantity: 45.0, unit: 'kg', low_stock_threshold: 10.0 },
  { id: 2, item_name: 'Aashirvaad Atta (आटा)', quantity: 12.0, unit: 'kg', low_stock_threshold: 15.0 },
  { id: 3, item_name: 'Mustard Oil (सरसों तेल)', quantity: 8.0, unit: 'L', low_stock_threshold: 10.0 },
  { id: 4, item_name: 'Tata Salt (नमक)', quantity: 30.0, unit: 'packets', low_stock_threshold: 10.0 },
  { id: 5, item_name: 'Toor Dal (दाल)', quantity: 18.5, unit: 'kg', low_stock_threshold: 10.0 },
  { id: 6, item_name: 'Milk (दूध)', quantity: 4.0, unit: 'packets', low_stock_threshold: 10.0 },
  { id: 7, item_name: 'Maggi (मैगी)', quantity: 40.0, unit: 'packets', low_stock_threshold: 15.0 },
  { id: 8, item_name: 'Tea Leaves (चाय पत्ती)', quantity: 9.0, unit: 'kg', low_stock_threshold: 5.0 }
];

const INITIAL_CUSTOMERS = [
  { id: 1, name: 'Ramesh Kumar', phone: '9876543210', total_balance: 1250.0 },
  { id: 2, name: 'Suresh Sharma', phone: '9123456780', total_balance: 450.0 },
  { id: 3, name: 'Pooja Devi', phone: '9988776655', total_balance: 800.0 }
];

const INITIAL_TRANSACTIONS = [
  { id: 1, customer_name: 'Ramesh Kumar', amount: 500.0, type: 'UDHAAR', notes: 'Monthly groceries credit', created_at: new Date(Date.now() - 3600000 * 2).toISOString() },
  { id: 2, customer_name: 'Suresh Sharma', amount: 200.0, type: 'JAMA', notes: 'Cash payment received', created_at: new Date(Date.now() - 3600000 * 5).toISOString() }
];

const HINDI_NUMBER_WORDS = {
  'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'panch': 5, 'paanch': 5, 'chhe': 6, 'saat': 7, 'aath': 8, 'nau': 9, 'das': 10,
  'gyarah': 11, 'barah': 12, 'terah': 13, 'chaudah': 14, 'pandrah': 15, 'solah': 16, 'satrah': 17, 'atharah': 18, 'unnis': 19, 'bees': 20,
  'pachees': 25, 'tees': 30, 'paintis': 35, 'chalis': 40, 'pachas': 50, 'saath': 60, 'sattar': 70, 'assi': 80, 'nabbe': 90,
  'sau': 100, 'so': 100, 'hazaar': 1000, 'hazar': 1000, 'lakh': 100000,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19, 'बीस': 20,
  'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90,
  'सौ': 100, 'हज़ार': 1000, 'हजार': 1000, 'लाख': 100000
};

export function parseSpokenAmount(text) {
  const t = text.toLowerCase();

  // Pattern A: '2000 500' -> 2500
  const mSplit = t.match(/\b([1-9]\d{0,1})000\s+([1-9]\d{1,2})\b/);
  if (mSplit) {
    return parseFloat(parseInt(mSplit[1]) * 1000 + parseInt(mSplit[2]));
  }

  // Pattern B: '200500' -> 2500
  const mGlued = t.match(/\b([1-9]\d{0,1})00([1-9]\d{2})\b/);
  if (mGlued) {
    return parseFloat(parseInt(mGlued[1]) * 1000 + parseInt(mGlued[2]));
  }

  // Spoken words
  const words = t.split(/\s+/);
  let total = 0;
  let current = 0;
  let matched = false;

  for (const w of words) {
    const clean = w.replace(/[,.!?]/g, '');
    const val = HINDI_NUMBER_WORDS[clean];
    if (val !== undefined) {
      matched = true;
      if ([100, 1000, 100000].includes(val)) {
        if (current === 0) current = 1;
        current *= val;
        total += current;
        current = 0;
      } else {
        current += val;
      }
    } else if (/^\d+$/.test(clean)) {
      matched = true;
      const numVal = parseInt(clean);
      if ([100, 1000].includes(numVal)) {
        if (current === 0) current = 1;
        current *= numVal;
        total += current;
        current = 0;
      } else {
        current += numVal;
      }
    }
  }

  total += current;
  if (matched && total > 0) return parseFloat(total);

  const numMatch = t.match(/\d+(?:\.\d+)?/);
  return numMatch ? parseFloat(numMatch[0]) : 100.0;
}

export function extractCustomerName(text, excludeKeywords) {
  const words = text.match(/[a-zA-Z\u0900-\u097F]+/g) || [];
  const stopwords = new Set([
    "ka", "ki", "ke", "ko", "ne", "me", "se", "pe", "par", "rupaye", "rs", "inr", "rupees", 
    "karo", "kardo", "likho", "likh", "bhai", "ji", "uncle", "aunty", "the", "a", "an", "and",
    ...excludeKeywords
  ]);

  for (const w of words) {
    if (!stopwords.has(w.toLowerCase())) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }
  }
  return "Ramesh";
}

export class LocalKiranaEngine {
  constructor() {
    this.inventory = JSON.parse(localStorage.getItem('sarita_local_inventory') || 'null') || INITIAL_INVENTORY;
    this.customers = JSON.parse(localStorage.getItem('sarita_local_customers') || 'null') || INITIAL_CUSTOMERS;
    this.transactions = JSON.parse(localStorage.getItem('sarita_local_transactions') || 'null') || INITIAL_TRANSACTIONS;
  }

  save() {
    localStorage.setItem('sarita_local_inventory', JSON.stringify(this.inventory));
    localStorage.setItem('sarita_local_customers', JSON.stringify(this.customers));
    localStorage.setItem('sarita_local_transactions', JSON.stringify(this.transactions));
  }

  getSnapshot() {
    return {
      inventory: [...this.inventory],
      customers: [...this.customers],
      transactions: [...this.transactions]
    };
  }

  processCommand(text) {
    const t = text.toLowerCase().trim();
    const amount = parseSpokenAmount(text);

    // 1. Summary & Udhaar Balance Inquiry
    const isUdhaarInquiry = (t.includes("udhar") || t.includes("udhaar") || t.includes("baki") || t.includes("baaki")) &&
      ["how much", "kitna", "kitni", "left", "remaining", "pending", "check", "batao", "dikhao", "total"].some(k => t.includes(k)) &&
      !/\d/.test(t);

    if (isUdhaarInquiry || ["summary", "hisaab", "hisab", "report", "aaj ka hisab", "total udhaar"].some(k => t.includes(k))) {
      const totalU = this.transactions.filter(x => x.type === 'UDHAAR').reduce((sum, x) => sum + x.amount, 0);
      const totalJ = this.transactions.filter(x => x.type === 'JAMA').reduce((sum, x) => sum + x.amount, 0);
      const pendingTotal = this.customers.reduce((sum, c) => sum + (c.total_balance || 0), 0);
      return {
        status: 'success',
        provider: 'Client Voice Engine',
        transcription: text,
        intent: 'SUMMARY_REPORT',
        message: `📊 Total Pending Udhaar: ₹${pendingTotal} | Today: ₹${totalU} Udhaar, ₹${totalJ} Jama (${this.transactions.length} entries)`,
        soundbox_text: `Kul baki udhaar ${Math.round(pendingTotal)} rupaye hai. Aaj ${Math.round(totalU)} rupaye udhaar aur ${Math.round(totalJ)} rupaye jama hua.`,
        data: { total_udhaar: totalU, total_jama: totalJ, pending_total: pendingTotal }
      };
    }

    // 2. Inventory Keywords
    const itemsMap = {
      "sugar": "Sugar (चीनी)", "cheeni": "Sugar (चीनी)", "chini": "Sugar (चीनी)",
      "atta": "Aashirvaad Atta (आटा)", "aashirvaad": "Aashirvaad Atta (आटा)", "wheat": "Aashirvaad Atta (आटा)",
      "oil": "Mustard Oil (सरसों तेल)", "tel": "Mustard Oil (सरसों तेल)", "sarson": "Mustard Oil (सरसों तेल)",
      "salt": "Tata Salt (नमक)", "namak": "Tata Salt (नमक)",
      "dal": "Toor Dal (दाल)", "daal": "Toor Dal (दाल)",
      "milk": "Milk (दूध)", "doodh": "Milk (दूध)",
      "maggi": "Maggi (मैगी)", "noodles": "Maggi (मैगी)",
      "tea": "Tea Leaves (चाय पत्ती)", "chai": "Tea Leaves (चाय पत्ती)"
    };

    let foundKey = Object.keys(itemsMap).find(k => t.includes(k));
    const stockUpdateKeywords = ["add", "jodo", "jod", "bhejo", "aaya", "aayi", "stock daalo", "maal aaya", "packet"];
    const stockQueryKeywords = ["kitna", "kitni", "stock", "bacha", "left", "inventory", "available", "hai kya"];

    if (foundKey && stockUpdateKeywords.some(k => t.includes(k))) {
      const itemName = itemsMap[foundKey];
      let item = this.inventory.find(i => i.item_name.toLowerCase().includes(foundKey));
      if (item) {
        item.quantity += amount;
      } else {
        item = { id: Date.now(), item_name: itemName, quantity: amount, unit: 'kg', low_stock_threshold: 10 };
        this.inventory.push(item);
      }
      this.save();
      return {
        status: 'success',
        provider: 'Client Voice Engine',
        transcription: text,
        intent: 'UPDATE_INVENTORY',
        message: `📦 Added ${amount} ${item.unit} to ${item.item_name}. New Total: ${item.quantity} ${item.unit}`,
        soundbox_text: `${item.item_name} me ${amount} jod diya. Naya stock ${item.quantity} ${item.unit} hai.`
      };
    }

    if (foundKey || stockQueryKeywords.some(k => t.includes(k))) {
      const search = foundKey || "sugar";
      const item = this.inventory.find(i => i.item_name.toLowerCase().includes(search)) || this.inventory[0];
      const lowAlert = item.quantity <= item.low_stock_threshold ? " ⚠️ Low Stock!" : "";
      return {
        status: 'success',
        provider: 'Client Voice Engine',
        transcription: text,
        intent: 'CHECK_INVENTORY',
        message: `📦 ${item.quantity} ${item.unit} of ${item.item_name} in stock.${lowAlert}`,
        soundbox_text: `${item.item_name} ka stock ${Math.round(item.quantity)} ${item.unit} bacha hai.`
      };
    }

    // 3. Jama (Payment received)
    const jamaKeywords = ["jama", "diye", "mil gaye", "received", "paid", "chukaya", "diya", "de gaya", "settled"];
    if (jamaKeywords.some(k => t.includes(k))) {
      const cust = extractCustomerName(t, jamaKeywords);
      let customer = this.customers.find(c => c.name.toLowerCase() === cust.toLowerCase());
      if (!customer) {
        customer = { id: Date.now(), name: cust, phone: '9876543210', total_balance: 0 };
        this.customers.push(customer);
      }
      customer.total_balance = Math.max(0, customer.total_balance - amount);
      const tx = { id: Date.now(), customer_name: customer.name, amount, type: 'JAMA', notes: text, created_at: new Date().toISOString() };
      this.transactions.unshift(tx);
      this.save();
      return {
        status: 'success',
        provider: 'Client Voice Engine',
        transcription: text,
        intent: 'RECORD_JAMA',
        message: `💰 Recorded ₹${amount} Jama (Payment) from ${customer.name}. Remaining Balance: ₹${customer.total_balance}`,
        soundbox_text: `${customer.name} se ${Math.round(amount)} rupaye jama prapt huye. Baki bacha ${Math.round(customer.total_balance)} rupaye.`
      };
    }

    // 4. Default: Record Udhaar (Credit given)
    const udhaarKeywords = ["udhaar", "udhar", "baaki", "khate me", "khatabook", "likh lo", "likho", "liya", "le gaya"];
    const cust = extractCustomerName(t, udhaarKeywords);
    let customer = this.customers.find(c => c.name.toLowerCase() === cust.toLowerCase());
    if (!customer) {
      customer = { id: Date.now(), name: cust, phone: '9876543210', total_balance: amount };
      this.customers.push(customer);
    } else {
      customer.total_balance += amount;
    }
    const tx = { id: Date.now(), customer_name: customer.name, amount, type: 'UDHAAR', notes: text, created_at: new Date().toISOString() };
    this.transactions.unshift(tx);
    this.save();
    return {
      status: 'success',
      provider: 'Client Voice Engine',
      transcription: text,
      intent: 'RECORD_UDHAAR',
      message: `✅ Recorded ₹${amount} Udhaar for ${customer.name}. Total Due: ₹${customer.total_balance}`,
      soundbox_text: `${customer.name} ka ${Math.round(amount)} rupaye udhaar darj kiya gaya. Kul baki ${Math.round(customer.total_balance)} rupaye.`
    };
  }

  generateWhatsAppReminder(customerId) {
    const cust = this.customers.find(c => c.id === customerId);
    if (!cust) return null;
    const upiLink = `upi://pay?pa=kirana@upi&pn=KiranaStore&am=${cust.total_balance}&cu=INR`;
    const message = `Namaste ${cust.name} ji, aapka Kirana Store pe ₹${Math.round(cust.total_balance)} ka baki hisaab baaki hai. Kripya suvidhanusar UPI ya cash dwara bhugtan karein. UPI Link: ${upiLink} - Dhanyawaad!`;
    const whatsappUrl = `https://wa.me/${cust.phone || '919876543210'}?text=${encodeURIComponent(message)}`;
    return { whatsappUrl, message };
  }
}
