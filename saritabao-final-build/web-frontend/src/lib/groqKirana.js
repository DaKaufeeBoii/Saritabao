import {
  generateAlerts,
  queryCustomerBalance,
  queryInventory,
  querySalesSummary,
  recordTransaction,
  updateInventoryItem,
} from './db';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_AUDIO_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const QWEN_MODEL = 'qwen/qwen3.8-27b';
const WHISPER_MODEL = 'whisper-large-v3-turbo';

export function resolveGroqApiKey(clientProvidedKey = '') {
  return (process.env.GROQ_API_KEY || clientProvidedKey || '').trim();
}

export async function transcribeAudioWithGroq(audioBlob, filename = 'recording.webm', clientKey = '') {
  const apiKey = resolveGroqApiKey(clientKey);
  if (!apiKey) {
    return { text: '', provider: 'No Groq Key', error: 'GROQ_API_KEY not configured' };
  }

  const formData = new FormData();
  formData.append('file', audioBlob, filename);
  formData.append('model', WHISPER_MODEL);
  formData.append('response_format', 'json');
  formData.append(
    'prompt',
    'Indian Kirana store Hindi, Hinglish, and English commands: kitna bikha hai, kitna quantity bacha hai, cheeni kitni bachi hai, sugar packets, atta, doodh, tel, udhaar, jama, ramesh, suresh, becha, sold, add stock, alerts dikhao.'
  );

  const res = await fetch(GROQ_AUDIO_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq Whisper HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  return {
    text: (data.text || '').trim(),
    provider: 'Groq Whisper v3 Turbo',
  };
}

const KIRANA_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_sales_summary',
      description:
        'Queries SQLite transactions table for today total sales (bikri / kitna bikha hai), udhaar given, jama received, pending udhaar, and top sold items.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_inventory',
      description:
        'Queries SQLite inventory table for stock quantity, unit, price, and low-stock status. Pass item_query like "sugar", "cheeni", "milk", "atta", "oil", or "all" for full stock.',
      parameters: {
        type: 'object',
        properties: {
          item_query: {
            type: 'string',
            description: 'Product name/keyword in English or Hindi, or "all" for everything.',
          },
        },
        required: ['item_query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_low_stock_alerts',
      description:
        'Queries SQLite inventory for items below low_stock_threshold and returns active Kirana stock alerts and reminders.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_customer_balance',
      description:
        'Queries SQLite customers table for pending Udhaar khata balance of a specific customer or all customers ("all").',
      parameters: {
        type: 'object',
        properties: {
          customer_name: {
            type: 'string',
            description: 'Customer name (e.g. "Ramesh") or "all".',
          },
        },
        required: ['customer_name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'record_transaction',
      description:
        'Records a new Kirana SALE (cash/UPI sale, decrements stock), UDHAAR (credit given), or JAMA (payment received) into SQLite.',
      parameters: {
        type: 'object',
        properties: {
          customer_name: { type: 'string', description: 'Customer name or "Walk-in Cash"' },
          item_name: { type: 'string', description: 'Item sold/bought if applicable (e.g. "Sugar", "Atta")' },
          quantity: { type: 'number', description: 'Quantity of item (default 1)' },
          amount: { type: 'number', description: 'Total rupee amount (0 to auto-calculate from price)' },
          type: { type: 'string', enum: ['SALE', 'UDHAAR', 'JAMA'] },
          notes: { type: 'string', description: 'Short summary note' },
        },
        required: ['type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_inventory',
      description: 'Adds restocked inventory quantity to SQLite inventory (e.g. after buying stock or scanning a supplier bill).',
      parameters: {
        type: 'object',
        properties: {
          item_name: { type: 'string', description: 'Product name' },
          quantity_delta: { type: 'number', description: 'Positive quantity to add' },
          unit: { type: 'string', description: 'Unit like packets, kg, L' },
        },
        required: ['item_name', 'quantity_delta'],
      },
    },
  },
];

async function executeTool(name, args = {}) {
  switch (name) {
    case 'get_sales_summary':
      return await querySalesSummary();
    case 'check_inventory':
      return await queryInventory(args.item_query || 'all');
    case 'get_low_stock_alerts':
      return await generateAlerts();
    case 'get_customer_balance':
      return await queryCustomerBalance(args.customer_name || 'all');
    case 'record_transaction':
      return await recordTransaction({
        customerName: args.customer_name || 'Walk-in Cash',
        itemName: args.item_name || '',
        quantity: args.quantity || 1,
        amount: args.amount || 0,
        type: args.type || 'SALE',
        notes: args.notes || '',
      });
    case 'update_inventory':
      return await updateInventoryItem({
        itemName: args.item_name || 'Item',
        quantityDelta: args.quantity_delta || 0,
        unit: args.unit || 'packets',
      });
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

function stripThinking(raw = '') {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

export async function runMultimodalKiranaAgent({ text = '', imageBase64 = '', clientKey = '' }) {
  const apiKey = resolveGroqApiKey(clientKey);
  const cleanText = (text || '').trim();

  if (!apiKey) {
    return await runDeterministicSqliteFallback(cleanText, Boolean(imageBase64));
  }

  const systemPrompt = `You are Saritabao (सरिताबाओ), a fast, friendly Voice-First AI Kirana Store Assistant connected to a live SQLite database.
RULES:
1. ALWAYS call the provided SQLite tools to answer questions about sales ("Kitna bikha hai?"), inventory ("Kitna quantity bacha hai?", "Cheeni kitni bachi hai?"), alerts, customer khata ("udhaar"), or to record SALE / UDHAAR / JAMA / restocks. NEVER make up database numbers.
2. If the user provides an IMAGE (handwritten parchi/khata note, supplier bill, or grocery product photo), carefully read every item, customer name, quantity, and rupee amount in the image, combine it with their voice/text instruction, call the right SQLite tools (check_inventory, record_transaction, or update_inventory), and report what you found and updated.
3. Reply ONLY with a valid JSON object matching:
{
  "message": "Concise Hinglish/English UI response with exact ₹ amounts/quantities and emojis",
  "soundbox_text": "Short natural Hindi sentence (no emojis, under 25 words) to speak aloud on the dukaan soundbox"
}`;

  const userContent = [];
  if (cleanText) {
    userContent.push({ type: 'text', text: cleanText });
  } else if (imageBase64) {
    userContent.push({
      type: 'text',
      text: 'Analyze this Kirana image (product, handwritten parchi, or bill). Check matching stock or record the entries into SQLite as appropriate and tell me.',
    });
  }
  if (imageBase64) {
    userContent.push({
      type: 'image_url',
      image_url: { url: imageBase64 },
    });
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? userContent[0].text : userContent },
  ];

  try {
    let toolsUsed = [];
    for (let hop = 0; hop < 4; hop++) {
      const res = await fetch(GROQ_CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: QWEN_MODEL,
          messages,
          tools: KIRANA_TOOLS,
          tool_choice: 'auto',
          temperature: 0.2,
          max_tokens: 900,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Groq Qwen HTTP ${res.status}: ${errBody.slice(0, 200)}`);
      }

      const payload = await res.json();
      const assistantMsg = payload.choices?.[0]?.message;
      if (!assistantMsg) throw new Error('Empty response from Qwen');

      messages.push(assistantMsg);

      if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
        for (const call of assistantMsg.tool_calls) {
          let parsedArgs = {};
          try {
            parsedArgs = call.function.arguments ? JSON.parse(call.function.arguments) : {};
          } catch {
            parsedArgs = {};
          }
          toolsUsed.push(call.function.name);
          const result = await executeTool(call.function.name, parsedArgs);
          messages.push({
            role: 'tool',
            tool_call_id: call.id,
            name: call.function.name,
            content: JSON.stringify(result),
          });
        }
        continue;
      }

      const cleaned = stripThinking(assistantMsg.content || '');
      let message = cleaned;
      let soundboxText = cleaned;
      try {
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const obj = JSON.parse(jsonMatch[0]);
          if (obj.message) message = obj.message;
          if (obj.soundbox_text) soundboxText = obj.soundbox_text;
        }
      } catch {
        // Keep clean text
      }

      return {
        status: 'success',
        provider: `Qwen3.8-27B Multimodal + SQLite${toolsUsed.length ? ` (${[...new Set(toolsUsed)].join(', ')})` : ''}`,
        transcription: cleanText || '[Image Analyzed by Qwen3.8-27B]',
        message,
        soundbox_text: soundboxText,
        tools_used: toolsUsed,
      };
    }

    throw new Error('Tool loop limit reached');
  } catch (err) {
    console.warn('Groq Qwen fallback triggered:', err.message);
    return await runDeterministicSqliteFallback(cleanText, Boolean(imageBase64), err.message);
  }
}

const HINDI_NUMBERS = {
  ek: 1, do: 2, teen: 3, char: 4, panch: 5, paanch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  bees: 20, pachees: 25, tees: 30, chalis: 40, pachas: 50, sau: 100, so: 100, hazaar: 1000, hazar: 1000,
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, दस: 10, बीस: 20, पचास: 50, सौ: 100, हज़ार: 1000, हजार: 1000,
};

function parseAmountOrQty(text) {
  const m = text.match(/\d+(?:\.\d+)?/);
  if (m) return parseFloat(m[0]);
  const words = text.toLowerCase().split(/\s+/);
  let total = 0;
  let cur = 0;
  for (const w of words) {
    const val = HINDI_NUMBERS[w.replace(/[,.!?]/g, '')];
    if (val) {
      if (val >= 100) {
        cur = (cur || 1) * val;
        total += cur;
        cur = 0;
      } else {
        cur += val;
      }
    }
  }
  return total + cur || 0;
}

function detectItemKeyword(t) {
  const map = {
    sugar: 'sugar', cheeni: 'sugar', chini: 'sugar', चीनी: 'sugar',
    milk: 'milk', doodh: 'milk', amul: 'milk', दूध: 'milk',
    parle: 'parle', biscuit: 'parle', बिस्कुट: 'parle',
    atta: 'atta', aashirvaad: 'atta', wheat: 'atta', आटा: 'atta',
    oil: 'oil', tel: 'oil', sarson: 'oil', तेल: 'oil',
    salt: 'salt', namak: 'salt', नमक: 'salt',
    dal: 'dal', daal: 'dal', दाल: 'dal',
    maggi: 'maggi', noodles: 'maggi', मैगी: 'maggi',
    tea: 'tea', chai: 'tea', चाय: 'tea',
    rice: 'rice', chawal: 'rice', चावल: 'rice',
  };
  for (const [k, v] of Object.entries(map)) {
    if (t.includes(k)) return v;
  }
  return '';
}

function extractCustomer(text, stopExtras = []) {
  const words = text.match(/[a-zA-Z\u0900-\u097F]+/g) || [];
  const stop = new Set([
    'ne', 'ka', 'ki', 'ke', 'ko', 'me', 'se', 'bhai', 'ji', 'rs', 'rupaye', 'udhaar', 'udhar',
    'jama', 'sold', 'becha', 'sale', 'add', 'liya', 'diya', 'karwaya', 'karo', ...stopExtras,
  ]);
  for (const w of words) {
    if (!stop.has(w.toLowerCase())) return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return 'Ramesh Kumar';
}

export async function runDeterministicSqliteFallback(text = '', hadImage = false, apiError = '') {
  const t = (text || '').toLowerCase();
  if (hadImage && apiError) {
    return {
      status: 'error',
      provider: 'Offline SQLite Engine',
      transcription: text || '[Image uploaded]',
      message: `⚠️ Image analysis requires a valid GROQ_API_KEY (${apiError}). Text & SQLite voice commands still work!`,
      soundbox_text: 'Photo padhne ke liye Groq API key chahiye.',
    };
  }

  // 1. Alerts query
  if (['alert', 'low stock', 'khatam', 'warning', 'kya kam'].some((k) => t.includes(k))) {
    const bundle = await generateAlerts();
    const listText = bundle.alerts.map((a) => a.message).join(' | ');
    const first = bundle.alerts[0];
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: bundle.alerts.length ? `🚨 Stock Alerts (${bundle.alerts.length}): ${listText}` : '✅ All inventory stock is healthy!',
      soundbox_text: first ? first.hindi_hint : 'Sabhi samaan ka stock poora hai.',
    };
  }

  // 2. Sales query ("Kitna bikha hai?")
  if (['bikha', 'bika', 'bikri', 'sales', 'sold today', 'kamai', 'hisaab', 'hisab', 'summary'].some((k) => t.includes(k))) {
    const s = await querySalesSummary();
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: `📊 Aaj Ki Bikri: ₹${Math.round(s.total_sales_amount)} (${s.total_sales_count} sales) | Pending Udhaar: ₹${Math.round(s.total_pending_udhaar)} | Jama: ₹${Math.round(s.total_jama_amount)}`,
      soundbox_text: `Aaj kul ${Math.round(s.total_sales_amount)} rupaye ka maal bika hai aur ${Math.round(s.total_pending_udhaar)} rupaye udhaar baki hai.`,
    };
  }

  const itemKey = detectItemKeyword(t);
  const numVal = parseAmountOrQty(text);

  // 3. Restock ("Add 20 packets sugar")
  if (itemKey && ['add', 'jodo', 'restock', 'aaya', 'daalo', 'stock add'].some((k) => t.includes(k))) {
    const updated = await updateInventoryItem({ itemName: itemKey, quantityDelta: numVal || 10 });
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: `📦 Added ${updated.added} ${updated.unit} to ${updated.item_name}. New Stock: ${updated.quantity} ${updated.unit}`,
      soundbox_text: `${updated.item_name} me ${updated.added} ${updated.unit} jod diya gaya. Naya stock ${updated.quantity} hai.`,
    };
  }

  // 4. Record Sale ("Becha 2 packet maggi", "Sold 1kg sugar")
  if (itemKey && ['becha', 'bech', 'sold', 'sale', 'bheja', 'bika'].some((k) => t.includes(k)) && !t.includes('kitna')) {
    const tx = await recordTransaction({
      customerName: 'Walk-in Cash',
      itemName: itemKey,
      quantity: numVal || 1,
      type: 'SALE',
      notes: text,
    });
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: `🛒 Recorded Sale: ${tx.quantity} × ${tx.item_name} for ₹${tx.amount}. Remaining Stock: ${tx.updated_stock ? `${tx.updated_stock.quantity} ${tx.updated_stock.unit}` : 'updated'}`,
      soundbox_text: `${tx.item_name} ki ${tx.amount} rupaye ki bikri darj ki gayi.`,
    };
  }

  // 5. Inventory check ("Kitna quantity bacha hai?", "Cheeni kitni bachi hai?")
  if (
    itemKey ||
    ['quantity', 'kitna', 'kitni', 'bacha', 'bachi', 'stock', 'left', 'remaining'].some((k) => t.includes(k))
  ) {
    if ((t.includes('udhar') || t.includes('udhaar') || t.includes('baki')) && !itemKey) {
      const s = await querySalesSummary();
      return {
        status: 'success',
        provider: 'SQLite Local Engine',
        transcription: text,
        message: `💰 Total Pending Udhaar across all customers: ₹${Math.round(s.total_pending_udhaar)}`,
        soundbox_text: `Kul baki udhaar ${Math.round(s.total_pending_udhaar)} rupaye hai.`,
      };
    }

    const inv = await queryInventory(itemKey || 'all');
    if (itemKey && inv.items.length > 0) {
      const it = inv.items[0];
      const warn = it.quantity <= it.low_stock_threshold ? ' 🚨 LOW STOCK!' : '';
      return {
        status: 'success',
        provider: 'SQLite Local Engine',
        transcription: text,
        message: `📦 ${it.item_name}: ${it.quantity} ${it.unit} left (₹${it.price_per_unit}/${it.unit}).${warn}`,
        soundbox_text: `${it.hindi_name || it.item_name} ka stock ${it.quantity} ${it.unit} bacha hai.`,
      };
    }

    const summary = inv.items
      .slice(0, 5)
      .map((i) => `${i.item_name.split('(')[0].trim()}: ${i.quantity} ${i.unit}`)
      .join(' | ');
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: `📦 Stock Check (${inv.low_stock.length} low): ${summary}`,
      soundbox_text: `Abhi ${inv.low_stock.length} samaan kam bache hain.`,
    };
  }

  // 6. Jama
  if (['jama', 'paid', 'received', 'chukaya', 'diya'].some((k) => t.includes(k))) {
    const cust = extractCustomer(text);
    const amt = numVal || 100;
    const tx = await recordTransaction({ customerName: cust, amount: amt, type: 'JAMA', notes: text });
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: `💰 Recorded ₹${tx.amount} Jama from ${tx.customer_name}. Remaining Balance: ₹${tx.new_balance}`,
      soundbox_text: `${tx.customer_name} se ${tx.amount} rupaye jama prapt huye.`,
    };
  }

  // 7. Udhaar default if amount or udhaar keyword found
  if (t.includes('udhar') || t.includes('udhaar') || numVal > 0) {
    const cust = extractCustomer(text);
    const amt = numVal || 100;
    const tx = await recordTransaction({ customerName: cust, amount: amt, itemName: itemKey, type: 'UDHAAR', notes: text });
    return {
      status: 'success',
      provider: 'SQLite Local Engine',
      transcription: text,
      message: `✅ Recorded ₹${tx.amount} Udhaar for ${tx.customer_name}. Total Due: ₹${tx.new_balance}`,
      soundbox_text: `${tx.customer_name} ka ${tx.amount} rupaye udhaar darj kiya gaya.`,
    };
  }

  // Default helpful summary
  const s = await querySalesSummary();
  return {
    status: 'success',
    provider: 'SQLite Local Engine',
    transcription: text,
    message: `🤖 Try asking: "Kitna bikha hai?", "Sugar kitni bachi hai?", "Alerts dikhao", or "Ramesh 500 udhaar". (Today's sales: ₹${Math.round(s.total_sales_amount)})`,
    soundbox_text: 'Kripya apna sawal ya hisaab bolein.',
  };
}
