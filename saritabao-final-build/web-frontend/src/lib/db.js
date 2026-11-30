import fs from 'fs';
import path from 'path';
import initSqlJs from 'sql.js';

let dbInstance = null;
let sqlModulePromise = null;

function resolveDbPath() {
  if (process.env.VERCEL || process.env.VERCEL_ENV) {
    return '/tmp/sarita.db';
  }
  const dataDir = path.join(process.cwd(), 'data');
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.accessSync(dataDir, fs.constants.W_OK);
    return path.join(dataDir, 'sarita.db');
  } catch {
    return '/tmp/sarita.db';
  }
}

function resolveWasmPath() {
  const candidates = [
    path.join(process.cwd(), 'public', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'saritabao-final-build', 'web-frontend', 'public', 'sql-wasm.wasm'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function getSqlModule() {
  if (!sqlModulePromise) {
    const wasmPath = resolveWasmPath();
    sqlModulePromise = initSqlJs({
      locateFile: (file) => wasmPath || file,
    });
  }
  return sqlModulePromise;
}

function persistDb(db) {
  try {
    const dbPath = resolveDbPath();
    const binary = db.export();
    fs.writeFileSync(dbPath, Buffer.from(binary));
  } catch (err) {
    console.warn('SQLite file persist skipped:', err.message);
  }
}

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(db, sql, params = []) {
  const rows = queryAll(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function seedDemoData(db) {
  const countRow = queryOne(db, 'SELECT COUNT(*) AS cnt FROM inventory');
  if (countRow && countRow.cnt > 0) return;

  const now = Date.now();
  const isoAgo = (hoursAgo) => new Date(now - hoursAgo * 3600000).toISOString();

  // 10 realistic Kirana inventory items (4 low/critical stock for live alerts)
  const demoInventory = [
    ['Sugar (चीनी)', 'चीनी', 'sugar,cheeni,chini,sakkar,चीनी', 'Staples', 2, 'packets', 45, 10],
    ['Amul Milk (दूध)', 'दूध', 'milk,doodh,dudh,amul,दूध', 'Dairy', 2, 'packets', 33, 10],
    ['Parle-G Biscuit (बिस्कुट)', 'बिस्कुट', 'parle,parle-g,biscuit,biskut,बिस्कुट', 'Snacks', 3, 'packets', 10, 12],
    ['Aashirvaad Atta (आटा)', 'आटा', 'atta,aata,aashirvaad,wheat,flour,आटा', 'Staples', 4, 'kg', 58, 15],
    ['Mustard Oil (सरसों तेल)', 'सरसों तेल', 'oil,tel,sarson,mustard,सरसों तेल,तेल', 'Cooking', 6, 'L', 165, 8],
    ['Tata Salt (नमक)', 'नमक', 'salt,namak,tata salt,नमक', 'Staples', 28, 'packets', 28, 10],
    ['Toor Dal (अरहर दाल)', 'दाल', 'dal,daal,toor,arhar,दाल', 'Pulses', 16.5, 'kg', 155, 10],
    ['Maggi Masala (मैगी)', 'मैगी', 'maggi,maggie,noodles,मैगी', 'Snacks', 35, 'packets', 14, 15],
    ['Tata Tea Gold (चाय पत्ती)', 'चाय पत्ती', 'tea,chai,chay,tata tea,चाय', 'Beverages', 9, 'packets', 140, 5],
    ['Basmati Rice (चावल)', 'चावल', 'rice,chawal,basmati,चावल', 'Staples', 24, 'kg', 95, 10],
  ];

  for (const row of demoInventory) {
    db.run(
      `INSERT INTO inventory (item_name, hindi_name, keywords, category, quantity, unit, price_per_unit, low_stock_threshold, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...row, isoAgo(1)]
    );
  }

  const demoCustomers = [
    ['Ramesh Kumar', '9876543210', 1450],
    ['Suresh Sharma', '9123456780', 450],
    ['Pooja Devi', '9988776655', 850],
    ['Vikram Yadav', '9811223344', 2100],
    ['Sunita Verma', '9765432109', 320],
    ['Mohan Lal', '9822334455', 0],
  ];

  for (const c of demoCustomers) {
    db.run(
      `INSERT INTO customers (name, phone, total_balance, updated_at) VALUES (?, ?, ?, ?)`,
      [...c, isoAgo(2)]
    );
  }

  // Rich demo sales, udhaar & jama transactions for "Kitna bikha hai?"
  const demoTransactions = [
    ['Walk-in Cash', 'Aashirvaad Atta (आटा)', 5, 290, 'SALE', 'Sold 5 kg Atta (Cash)', isoAgo(0.4)],
    ['UPI Customer', 'Mustard Oil (सरसों तेल)', 2, 330, 'SALE', 'Sold 2 L Mustard Oil via UPI', isoAgo(0.9)],
    ['Walk-in Cash', 'Maggi Masala (मैगी)', 10, 140, 'SALE', 'Sold 10 packets Maggi', isoAgo(1.3)],
    ['Mohan Lal', 'Basmati Rice (चावल)', 6, 570, 'SALE', 'Sold 6 kg Basmati Rice', isoAgo(2.0)],
    ['Walk-in Cash', 'Sugar (चीनी)', 4, 180, 'SALE', 'Sold 4 packets Sugar (brought stock down to 2!)', isoAgo(2.4)],
    ['Ramesh Kumar', 'Toor Dal (अरहर दाल)', 2, 500, 'UDHAAR', 'Ramesh bhai ne 500 ka udhaar liya', isoAgo(3.0)],
    ['Pooja Devi', 'Monthly Kirana', 1, 850, 'UDHAAR', 'Monthly ration credit on khata', isoAgo(4.2)],
    ['Suresh Sharma', 'Khata Payment', 1, 200, 'JAMA', 'Suresh ne 200 jama karwaya', isoAgo(5.0)],
  ];

  for (const tx of demoTransactions) {
    db.run(
      `INSERT INTO transactions (customer_name, item_name, quantity, amount, type, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      tx
    );
  }

  persistDb(db);
}

export async function getDb() {
  if (dbInstance) return dbInstance;

  const SQL = await getSqlModule();
  const dbPath = resolveDbPath();

  let db;
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_name TEXT NOT NULL,
      hindi_name TEXT DEFAULT '',
      keywords TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      quantity REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL DEFAULT 'packets',
      price_per_unit REAL NOT NULL DEFAULT 0,
      low_stock_threshold REAL NOT NULL DEFAULT 10,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      phone TEXT DEFAULT '9876543210',
      total_balance REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      item_name TEXT DEFAULT '',
      quantity REAL DEFAULT 1,
      amount REAL NOT NULL DEFAULT 0,
      type TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  seedDemoData(db);
  dbInstance = db;
  return db;
}

export async function resetDemoDb() {
  const db = await getDb();
  db.run('DELETE FROM transactions; DELETE FROM customers; DELETE FROM inventory;');
  seedDemoData(db);
  return getSnapshot();
}

export async function generateAlerts() {
  const db = await getDb();
  const lowItems = queryAll(
    db,
    'SELECT * FROM inventory WHERE quantity <= low_stock_threshold ORDER BY (quantity / MAX(low_stock_threshold, 1)) ASC'
  );
  const topUdhaar = queryOne(
    db,
    'SELECT * FROM customers WHERE total_balance > 0 ORDER BY total_balance DESC LIMIT 1'
  );
  const salesRow = queryOne(
    db,
    "SELECT COALESCE(SUM(amount), 0) AS total_sales, COUNT(*) AS cnt FROM transactions WHERE type = 'SALE'"
  );

  const alerts = lowItems.map((item) => {
    const shortName = item.item_name.split('(')[0].trim();
    const qtyDisplay = Number.isInteger(item.quantity) ? item.quantity : Number(item.quantity.toFixed(1));
    const isCritical = item.quantity <= 3;
    return {
      id: `low-${item.id}`,
      severity: isCritical ? 'critical' : 'warning',
      item_name: item.item_name,
      quantity: qtyDisplay,
      unit: item.unit,
      message: `${isCritical ? '🚨' : '⚠️'} ${shortName} only ${qtyDisplay} ${item.unit} left!`,
      hindi_hint: `${item.hindi_name || shortName} sirf ${qtyDisplay} ${item.unit} bacha hai`,
    };
  });

  // Add smart random/rotating Kirana insights from real SQLite DB
  const rotatingInsights = [];
  if (topUdhaar) {
    rotatingInsights.push({
      id: `udhaar-${topUdhaar.id}`,
      severity: 'info',
      message: `💬 Reminder: ${topUdhaar.name} has ₹${Math.round(topUdhaar.total_balance)} pending Udhaar.`,
      hindi_hint: `${topUdhaar.name} ka ${Math.round(topUdhaar.total_balance)} rupaye udhaar baki hai`,
    });
  }
  if (salesRow && salesRow.cnt > 0) {
    rotatingInsights.push({
      id: 'sales-pulse',
      severity: 'info',
      message: `📈 Today's Counter Sales: ₹${Math.round(salesRow.total_sales)} across ${salesRow.cnt} bills.`,
      hindi_hint: `Aaj ${Math.round(salesRow.total_sales)} rupaye ki bikri hui hai`,
    });
  }

  return {
    alerts,
    insights: rotatingInsights,
    featured_random_alert:
      alerts.length > 0
        ? alerts[Math.floor(Math.random() * Math.min(alerts.length, 3))]
        : rotatingInsights[0] || null,
  };
}

export async function getSnapshot() {
  const db = await getDb();
  const inventory = queryAll(db, 'SELECT * FROM inventory ORDER BY id ASC');
  const customers = queryAll(db, 'SELECT * FROM customers ORDER BY total_balance DESC, name ASC');
  const transactions = queryAll(db, 'SELECT * FROM transactions ORDER BY id DESC LIMIT 50');
  const alertBundle = await generateAlerts();
  const salesSummary = await querySalesSummary();

  return {
    inventory,
    customers,
    transactions,
    alerts: alertBundle.alerts,
    insights: alertBundle.insights,
    featured_alert: alertBundle.featured_random_alert,
    stats: salesSummary,
  };
}

export async function querySalesSummary() {
  const db = await getDb();
  const rows = queryAll(
    db,
    `SELECT type, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total_amount
     FROM transactions GROUP BY type`
  );

  const summary = {
    total_sales_amount: 0,
    total_sales_count: 0,
    total_udhaar_amount: 0,
    total_udhaar_count: 0,
    total_jama_amount: 0,
    total_jama_count: 0,
    total_pending_udhaar: 0,
    top_sold_items: [],
  };

  for (const r of rows) {
    if (r.type === 'SALE') {
      summary.total_sales_amount = r.total_amount;
      summary.total_sales_count = r.count;
    } else if (r.type === 'UDHAAR') {
      summary.total_udhaar_amount = r.total_amount;
      summary.total_udhaar_count = r.count;
    } else if (r.type === 'JAMA') {
      summary.total_jama_amount = r.total_amount;
      summary.total_jama_count = r.count;
    }
  }

  const pending = queryOne(db, 'SELECT COALESCE(SUM(total_balance), 0) AS bal FROM customers');
  summary.total_pending_udhaar = pending ? pending.bal : 0;

  summary.top_sold_items = queryAll(
    db,
    `SELECT item_name, COALESCE(SUM(quantity), 0) AS qty_sold, COALESCE(SUM(amount), 0) AS revenue
     FROM transactions WHERE type = 'SALE' AND item_name != ''
     GROUP BY item_name ORDER BY revenue DESC LIMIT 5`
  );

  return summary;
}

export async function queryInventory(searchTerm = '') {
  const db = await getDb();
  const q = (searchTerm || '').trim().toLowerCase();
  const all = queryAll(db, 'SELECT * FROM inventory ORDER BY id ASC');

  if (!q || q === 'all' || q === 'sab') {
    return { items: all, low_stock: all.filter((i) => i.quantity <= i.low_stock_threshold) };
  }

  const matched = all.filter(
    (item) =>
      item.item_name.toLowerCase().includes(q) ||
      item.hindi_name.toLowerCase().includes(q) ||
      item.keywords.toLowerCase().split(',').some((k) => q.includes(k.trim()) || k.trim().includes(q))
  );

  return {
    items: matched,
    low_stock: matched.filter((i) => i.quantity <= i.low_stock_threshold),
  };
}

export async function queryCustomerBalance(customerName = '') {
  const db = await getDb();
  const q = (customerName || '').trim().toLowerCase();
  if (!q || q === 'all') {
    return queryAll(db, 'SELECT * FROM customers WHERE total_balance > 0 ORDER BY total_balance DESC');
  }
  return queryAll(
    db,
    'SELECT * FROM customers WHERE LOWER(name) LIKE ? ORDER BY total_balance DESC',
    [`%${q}%`]
  );
}

export async function recordTransaction({
  customerName = 'Walk-in Cash',
  itemName = '',
  quantity = 1,
  amount = 0,
  type = 'SALE',
  notes = '',
}) {
  const db = await getDb();
  const cleanType = ['SALE', 'UDHAAR', 'JAMA'].includes(String(type).toUpperCase())
    ? String(type).toUpperCase()
    : 'SALE';
  const cleanCustomer = (customerName || 'Walk-in Cash').trim();
  const cleanQty = Number(quantity) > 0 ? Number(quantity) : 1;
  let cleanAmount = Number(amount) || 0;
  let matchedItem = null;

  if (itemName) {
    const res = await queryInventory(itemName);
    if (res.items.length > 0) {
      matchedItem = res.items[0];
    }
  }

  // If amount wasn't given for a SALE with a known item, compute from unit price
  if (cleanAmount <= 0 && matchedItem && matchedItem.price_per_unit > 0) {
    cleanAmount = matchedItem.price_per_unit * cleanQty;
  }
  if (cleanAmount <= 0) cleanAmount = 100;

  const now = new Date().toISOString();
  const finalItemName = matchedItem ? matchedItem.item_name : itemName || (cleanType === 'JAMA' ? 'Khata Payment' : 'Kirana Items');

  db.run(
    `INSERT INTO transactions (customer_name, item_name, quantity, amount, type, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [cleanCustomer, finalItemName, cleanQty, cleanAmount, cleanType, notes || `${cleanType} entry`, now]
  );

  // Update customer balance for UDHAAR / JAMA
  let newBalance = 0;
  if (cleanType === 'UDHAAR' || cleanType === 'JAMA') {
    const existing = queryOne(db, 'SELECT * FROM customers WHERE LOWER(name) LIKE ?', [`%${cleanCustomer.toLowerCase()}%`]);
    if (existing) {
      newBalance =
        cleanType === 'UDHAAR'
          ? existing.total_balance + cleanAmount
          : Math.max(0, existing.total_balance - cleanAmount);
      db.run('UPDATE customers SET total_balance = ?, updated_at = ? WHERE id = ?', [
        newBalance,
        now,
        existing.id,
      ]);
    } else {
      newBalance = cleanType === 'UDHAAR' ? cleanAmount : 0;
      db.run('INSERT INTO customers (name, phone, total_balance, updated_at) VALUES (?, ?, ?, ?)', [
        cleanCustomer,
        '9876543210',
        newBalance,
        now,
      ]);
    }
  }

  // Decrement stock if an inventory item was sold or given on credit
  let updatedStock = null;
  if (matchedItem && (cleanType === 'SALE' || (cleanType === 'UDHAAR' && itemName))) {
    const nextQty = Math.max(0, Number((matchedItem.quantity - cleanQty).toFixed(2)));
    db.run('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?', [
      nextQty,
      now,
      matchedItem.id,
    ]);
    updatedStock = { ...matchedItem, quantity: nextQty };
  }

  persistDb(db);

  return {
    type: cleanType,
    customer_name: cleanCustomer,
    item_name: finalItemName,
    quantity: cleanQty,
    amount: cleanAmount,
    new_balance: newBalance,
    updated_stock: updatedStock,
  };
}

export async function updateInventoryItem({ itemName, quantityDelta = 0, unit = 'packets', pricePerUnit = 0 }) {
  const db = await getDb();
  const now = new Date().toISOString();
  const res = await queryInventory(itemName);
  const delta = Number(quantityDelta) || 0;

  if (res.items.length > 0) {
    const item = res.items[0];
    const nextQty = Math.max(0, Number((item.quantity + delta).toFixed(2)));
    db.run('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?', [nextQty, now, item.id]);
    persistDb(db);
    return { ...item, quantity: nextQty, added: delta, created: false };
  }

  const cleanName = itemName ? itemName.charAt(0).toUpperCase() + itemName.slice(1) : 'New Item';
  const startQty = Math.max(0, delta);
  db.run(
    `INSERT INTO inventory (item_name, hindi_name, keywords, category, quantity, unit, price_per_unit, low_stock_threshold, updated_at)
     VALUES (?, ?, ?, 'General', ?, ?, ?, 10, ?)`,
    [cleanName, cleanName, cleanName.toLowerCase(), startQty, unit || 'packets', pricePerUnit || 50, now]
  );
  persistDb(db);
  return { item_name: cleanName, quantity: startQty, unit: unit || 'packets', added: delta, created: true };
}
