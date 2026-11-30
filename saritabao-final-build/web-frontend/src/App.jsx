import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Mic, MicOff, Send, Package, IndianRupee, Volume2, VolumeX,
  Users, ShoppingBag, Zap, MessageCircle, ArrowUpRight, ArrowDownLeft,
  Search, ShieldAlert, Sparkles, ChevronRight, Store, Radio, Settings,
  RotateCcw, Sliders, CheckCircle2, X
} from 'lucide-react';
import { LocalKiranaEngine } from './localEngine';
import logoImg from './logo.png';

const localEngine = new LocalKiranaEngine();
// Explicitly check for local dev server port 5173 or local container 3000
const isLocalhost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const API_BASE = (isLocalhost && window.location.port === '5173') ? 'http://localhost:8000' : (isLocalhost && window.location.port === '3000' ? '' : null);



export default function App() {
  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger', 'inventory', 'customers', 'settings'
  const [isRecording, setIsRecording] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [systemMessage, setSystemMessage] = useState("");
  const [soundboxMuted, setSoundboxMuted] = useState(false);
  const [lastTranscript, setLastTranscript] = useState("");
  const [sttProvider, setSttProvider] = useState("Universal Audio Engine");
  const [textInput, setTextInput] = useState("");
  const [speechLang, setSpeechLang] = useState("hi-IN");

  // Bootup sequence state with persistence
  const [showBootAnimation, setShowBootAnimation] = useState(() => {
    return localStorage.getItem('saritabao_boot_enabled') !== 'false';
  });
  const [isBooting, setIsBooting] = useState(() => {
    return localStorage.getItem('saritabao_boot_enabled') !== 'false';
  });
  const [bootStep, setBootStep] = useState(0);

  const samplePrompts = [
    { label: "Udhaar", text: "Ramesh bhai ne 500 ka udhaar liya" },
    { label: "2500 Udhaar", text: "Ramesh ne do hazaar paanch sau udhaar liya" },
    { label: "Jama", text: "Suresh ne 200 jama karwaya" },
    { label: "Stock", text: "Cheeni kitni bachi hai?" },
    { label: "Restock", text: "Add 20kg atta" },
    { label: "Hisaab", text: "Aaj ka hisaab dikhao" }
  ];

  // MediaRecorder + WebSpeech capture refs
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const webSpeechResultRef = useRef("");
  const isRecordingRef = useRef(false);
  const speechErrorRef = useRef(null);
  const speechHeardRef = useRef(false);
  const finalizedSessionRef = useRef(false);
  const pressStartTimeRef = useRef(0);
  const stopTimeoutRef = useRef(null);

  useEffect(() => {
    fetchData();
    initWebSpeechFallback();

    // Boot animation stepper
    if (isBooting) {
      const t1 = setTimeout(() => setBootStep(1), 600);
      const t2 = setTimeout(() => setBootStep(2), 1400);
      const t3 = setTimeout(() => setBootStep(3), 2200);
      const t4 = setTimeout(() => setIsBooting(false), 2900);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        clearTimeout(t4);
      };
    }
  }, [isBooting]);

  const toggleBootAnimationSetting = (enabled) => {
    setShowBootAnimation(enabled);
    localStorage.setItem('saritabao_boot_enabled', enabled ? 'true' : 'false');
  };

  const replayBootAnimation = () => {
    setBootStep(0);
    setIsBooting(true);
  };

  const fetchData = async () => {
    if (API_BASE === null) {
      const snap = localEngine.getSnapshot();
      setTransactions(snap.transactions);
      setInventory(snap.inventory);
      setCustomers(snap.customers);
      return;
    }

    try {
      const [txRes, invRes, custRes] = await Promise.all([
        fetch(`${API_BASE}/api/transactions`).then(r => r.ok ? r.json() : null),
        fetch(`${API_BASE}/api/inventory`).then(r => r.ok ? r.json() : null),
        fetch(`${API_BASE}/api/customers`).then(r => r.ok ? r.json() : null)
      ]);
      if (txRes && txRes.transactions) setTransactions(txRes.transactions);
      if (invRes && invRes.inventory) setInventory(invRes.inventory);
      if (custRes && custRes.customers) setCustomers(custRes.customers);
    } catch (e) {
      console.warn("Backend not available, using client offline storage engine", e);
      const snap = localEngine.getSnapshot();
      setTransactions(snap.transactions);
      setInventory(snap.inventory);
      setCustomers(snap.customers);
    }
  };

  const initWebSpeechFallback = () => {
    // Kept for initial setup check if SpeechRecognition exists
  };

  const speakSoundbox = (text) => {
    if (soundboxMuted || !('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'hi-IN';
    utterance.rate = 1.0;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  const formatSpeechError = (errCode) => {
    switch (errCode) {
      case 'not-allowed':
      case 'service-not-allowed':
        return "⚠️ Microphone permission denied or blocked. Click the lock/mic icon in your browser URL bar → Allow Microphone.";
      case 'network':
        return "⚠️ Browser Web Speech failed ('network' error): Chrome's cloud speech server is unreachable in this browser/network (often blocked in Brave/Edge/Chromium or VPN). Try Google Chrome, run locally via Docker, or type below.";
      case 'audio-capture':
        return "⚠️ No microphone audio detected ('audio-capture'). Check your Windows microphone privacy settings and default input device.";
      case 'language-not-supported':
        return `⚠️ Language '${speechLang}' is not supported by your browser's speech engine. Try tapping the language pill to switch hi-IN ⇄ en-IN.`;
      case 'no-speech':
        return "❌ Mic listened, but heard no speech. Check that your mic isn't muted or switch hi-IN ⇄ en-IN.";
      default:
        return `⚠️ Speech recognition error (${errCode}). Check mic permissions or type below.`;
    }
  };

  const finalizeSpeechCapture = () => {
    if (finalizedSessionRef.current) return;
    finalizedSessionRef.current = true;
    clearTimeout(stopTimeoutRef.current);

    isRecordingRef.current = false;
    setIsRecording(false);

    const text = webSpeechResultRef.current.trim();
    if (text) {
      processVoiceCommand(text);
      return;
    }

    setIsProcessing(false);
    if (speechErrorRef.current) {
      setSystemMessage(formatSpeechError(speechErrorRef.current));
    } else if (!speechHeardRef.current) {
      setSystemMessage("❌ Mic opened, but no voice audio reached the browser. Check your active mic input in browser/Windows settings (or switch hi-IN ⇄ en-IN).");
    } else {
      setSystemMessage("❌ Voice detected, but speech engine returned no words. Speak a full phrase clearly or switch hi-IN ⇄ en-IN.");
    }
  };

  const startRecording = () => {
    if (isRecordingRef.current) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    // Reset session state synchronously
    clearTimeout(stopTimeoutRef.current);
    webSpeechResultRef.current = "";
    speechErrorRef.current = null;
    speechHeardRef.current = false;
    finalizedSessionRef.current = false;
    audioChunksRef.current = [];
    setLastTranscript("");
    setIsProcessing(false);

    if (API_BASE === null && !SpeechRecognition) {
      setSystemMessage("⚠️ Browser SpeechRecognition is not supported here (try Google Chrome or Edge, or type your command above).");
      return;
    }

    isRecordingRef.current = true;
    setIsRecording(true);
    setSystemMessage(`🔴 Starting mic (${speechLang})...`);

    if (SpeechRecognition) {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = speechLang;

      recognition.onstart = () => {
        if (isRecordingRef.current) {
          setSystemMessage(`🔴 Mic open (${speechLang})... Speak now`);
        }
      };

      recognition.onaudiostart = () => {
        if (isRecordingRef.current) {
          setSystemMessage(`🎤 Listening (${speechLang})... Speak clearly`);
        }
      };

      recognition.onspeechstart = () => {
        speechHeardRef.current = true;
        if (isRecordingRef.current) {
          setSystemMessage("🗣️ Hearing voice... keep speaking");
        }
      };

      recognition.onresult = (event) => {
        speechHeardRef.current = true;
        let finalized = '';
        let interim = '';
        for (let i = 0; i < event.results.length; ++i) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalized += chunk + ' ';
          } else {
            interim += chunk;
          }
        }
        const text = (finalized + interim).trim();
        if (text) {
          webSpeechResultRef.current = text;
          setLastTranscript(text);
        }
      };

      recognition.onerror = (e) => {
        console.warn("SpeechRecognition error:", e.error);
        if (e.error !== 'aborted') {
          speechErrorRef.current = e.error;
        }
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'network' || e.error === 'audio-capture') {
          if (API_BASE === null) {
            isRecordingRef.current = false;
            setIsRecording(false);
            setIsProcessing(false);
            finalizedSessionRef.current = true;
            setSystemMessage(formatSpeechError(e.error));
          }
        }
      };

      recognition.onend = () => {
        // In static mode, onend guarantees final onresult packets have arrived
        if (API_BASE === null) {
          if (isRecordingRef.current && !webSpeechResultRef.current.trim() && !speechErrorRef.current) {
            // Browser closed recognition (e.g. pause or timeout) before user released
            finalizeSpeechCapture();
          } else {
            finalizeSpeechCapture();
          }
        }
      };

      try {
        // Must execute synchronously inside user gesture handler
        recognition.start();
        recognitionRef.current = recognition;
      } catch (e) {
        console.warn("SpeechRecognition start error:", e);
        if (API_BASE === null) {
          isRecordingRef.current = false;
          setIsRecording(false);
          setSystemMessage(`⚠️ Could not start microphone: ${e.message || 'unknown error'}`);
          return;
        }
      }
    }

    // Only capture MediaRecorder hardware stream when a live backend API is available
    // (running getUserMedia concurrently on static sites can conflict with WebSpeech on Windows)
    if (API_BASE !== null) {
      navigator.mediaDevices.getUserMedia({ 
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true
        } 
      }).then((stream) => {
        if (!isRecordingRef.current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        const options = { mimeType: 'audio/webm' };
        let mediaRecorder;
        try {
          mediaRecorder = new MediaRecorder(stream, options);
        } catch (e) {
          mediaRecorder = new MediaRecorder(stream);
        }

        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = () => {
          stream.getTracks().forEach(track => track.stop());
          const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
          handleRecordingComplete(audioBlob);
        };

        mediaRecorder.start(100);
        mediaRecorderRef.current = mediaRecorder;
      }).catch((err) => {
        console.warn("MediaRecorder permission error:", err);
        if (!recognitionRef.current) {
          isRecordingRef.current = false;
          setIsRecording(false);
          setSystemMessage("⚠️ Microphone permission needed. Click the lock/mic icon in your browser URL bar.");
        }
      });
    }
  };

  const stopRecording = () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    setIsRecording(false);
    setIsProcessing(true);
    setSystemMessage("⚡ Processing voice...");

    if (API_BASE !== null && mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.error("Error stopping recorder", e);
        finalizeSpeechCapture();
      }
      return;
    }

    // Static / WebSpeech path: tell SpeechRecognition to stop & flush final results, then finalize on onend
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        finalizeSpeechCapture();
      }
      stopTimeoutRef.current = setTimeout(finalizeSpeechCapture, 1500);
    } else {
      finalizeSpeechCapture();
    }
  };

  const handleRecordingComplete = async (audioBlob) => {
    setIsProcessing(true);
    setSystemMessage("Processing voice...");

    if (audioBlob && audioBlob.size > 200 && API_BASE !== null) {
      try {
        const formData = new FormData();
        formData.append('audio', audioBlob, 'recording.webm');

        const response = await fetch(`${API_BASE}/api/voice-upload`, {
          method: 'POST',
          body: formData
        });
        if (response.ok) {
          const data = await response.json();
          if (data && data.status === 'success') {
            setSttProvider(data.provider || "Wispr Flow / Speech Engine");
            setLastTranscript(data.transcription);
            setSystemMessage(data.message);
            if (data.soundbox_text) {
              speakSoundbox(data.soundbox_text);
            }
            fetchData();
            setIsProcessing(false);
            return;
          } else if (data && data.message) {
            setSystemMessage(`⚠️ ${data.message}`);
            setIsProcessing(false);
            return;
          }
        }
      } catch (err) {
        console.warn("Backend audio upload failed, trying text fallback", err);
      }
    }

    // Wait briefly if backend failed and WebSpeech was still finalizing
    await new Promise(resolve => setTimeout(resolve, 400));
    finalizeSpeechCapture();
  };

  const processVoiceCommand = async (text) => {
    if (!text) return;
    setIsProcessing(true);
    setSystemMessage("Running command...");

    if (API_BASE === null) {
      const res = localEngine.processCommand(text);
      setSttProvider(res.provider || "Client Voice Engine");
      setSystemMessage(res.message);
      if (res.soundbox_text) {
        speakSoundbox(res.soundbox_text);
      }
      const snap = localEngine.getSnapshot();
      setTransactions(snap.transactions);
      setInventory(snap.inventory);
      setCustomers(snap.customers);
      setIsProcessing(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/text-command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (response.ok) {
        const data = await response.json();
        if (data.status === 'success') {
          setSystemMessage(data.message);
          if (data.soundbox_text) {
            speakSoundbox(data.soundbox_text);
          }
          fetchData();
        } else {
          setSystemMessage(`❌ ${data.message || 'Error processing speech'}`);
        }
      } else {
        throw new Error("HTTP " + response.status);
      }
    } catch (err) {
      console.warn("API request failed, running client local NLP engine:", err);
      const res = localEngine.processCommand(text);
      setSttProvider(res.provider || "Client Voice Engine");
      setSystemMessage(res.message);
      if (res.soundbox_text) {
        speakSoundbox(res.soundbox_text);
      }
      const snap = localEngine.getSnapshot();
      setTransactions(snap.transactions);
      setInventory(snap.inventory);
      setCustomers(snap.customers);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleQuickPrompt = (prompt) => {
    setLastTranscript(prompt);
    processVoiceCommand(prompt);
  };

  const sendWhatsAppReminder = async (custId) => {
    try {
      const res = await fetch(`${API_BASE}/api/reminders/generate-whatsapp?customer_id=${custId}`);
      const data = await res.json();
      if (data && data.whatsapp_url) {
        window.open(data.whatsapp_url, '_blank');
        return;
      }
    } catch (e) {
      console.warn("Backend whatsapp endpoint unavailable, generating via client:", e);
    }
    const res = localEngine.generateWhatsAppReminder(custId);
    if (res && res.whatsappUrl) {
      window.open(res.whatsappUrl, '_blank');
    }
  };

  const totalUdhaarPending = customers.reduce((sum, c) => sum + (c.total_balance || 0), 0);
  const lowStockCount = inventory.filter(i => i.quantity <= i.low_stock_threshold).length;

  return (
    <div style={styles.appContainer}>
      
      {/* ======================================================== */}
      {/* INTERACTIVE BOOTUP ANIMATION SEQUENCE */}
      {/* ======================================================== */}
      <AnimatePresence>
        {isBooting && showBootAnimation && (
          <motion.div 
            initial={{ opacity: 1 }} 
            exit={{ opacity: 0, scale: 1.05 }} 
            transition={{ duration: 0.5 }} 
            style={styles.bootOverlay}
          >
            {/* Animated Logo Container */}
            <motion.div 
              initial={{ scale: 0.5, rotate: -10, opacity: 0 }}
              animate={{ scale: [0.5, 1.1, 1], rotate: [-10, 5, 0], opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              style={styles.bootLogoWrapper}
            >
              <img src={logoImg} alt="Saritabao Logo" style={styles.bootLogoImg} />
            </motion.div>

            {/* Glowing Brand Title */}
            <motion.h1 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.6 }}
              style={styles.bootTitle}
            >
              सरिताबाओ
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
              style={styles.bootSubtitle}
            >
              India Runs on Voice • Wispr Flow AI
            </motion.p>

            {/* Interactive Boot Status Stepper */}
            <div style={styles.bootStepper}>
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: bootStep === 1 ? '35%' : bootStep === 2 ? '70%' : '100%' }}
                transition={{ duration: 0.6, ease: "easeInOut" }}
                style={styles.bootProgressBar}
              />
            </div>

            <div style={styles.bootStatusText}>
              {bootStep === 0 && "⚡ Initializing Audio Pipeline..."}
              {bootStep === 1 && "🎙️ Loading Wispr Flow Voice Engine..."}
              {bootStep === 2 && "📊 Connecting PostgreSQL Supabase & Khata..."}
              {bootStep === 3 && "✨ Dukaan Sahayak Ready!"}
            </div>

            <button 
              style={styles.skipBootBtn}
              onClick={() => setIsBooting(false)}
            >
              Skip
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================== */}
      {/* MATERIAL 3 APP BAR */}
      {/* ======================================================== */}
      <header style={styles.topAppBar}>
        <div style={styles.headerLeft}>
          <div style={styles.appLogoMiniWrapper}>
            <img src={logoImg} alt="Logo" style={styles.appLogoMini} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={styles.appTitle}>Saritabao</span>
              <span style={styles.appBadge}>WISPR FLOW</span>
            </div>
            <span style={styles.appSub}>Voice-First Kirana Commerce</span>
          </div>
        </div>

        <div style={styles.headerRight}>
          <button 
            style={styles.actionIconBtn} 
            onClick={() => setSoundboxMuted(!soundboxMuted)}
            title="Toggle Soundbox Speaker Feedback"
          >
            {soundboxMuted ? <VolumeX size={19} color="#94a3b8" /> : <Volume2 size={19} color="#22c55e" />}
          </button>
          <button 
            style={{ ...styles.actionIconBtn, marginLeft: 8 }} 
            onClick={() => setActiveTab(activeTab === 'settings' ? 'ledger' : 'settings')}
            title="Settings & Boot Animation"
          >
            <Settings size={19} color={activeTab === 'settings' ? '#38bdf8' : '#ffffff'} />
          </button>
        </div>
      </header>

      {/* Overview Cards (Daily Stats) */}
      <div style={styles.summaryRow}>
        <div style={styles.summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ ...styles.statIconDot, backgroundColor: '#fee2e2' }}>
              <ArrowDownLeft size={14} color="#ef4444" />
            </div>
            <span style={styles.statLabel}>Pending Udhaar</span>
          </div>
          <span style={styles.statAmount}>₹{totalUdhaarPending.toLocaleString('en-IN')}</span>
        </div>

        <div style={styles.summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ ...styles.statIconDot, backgroundColor: '#fef3c7' }}>
              <ShieldAlert size={14} color="#f59e0b" />
            </div>
            <span style={styles.statLabel}>Low Stock</span>
          </div>
          <span style={{ ...styles.statAmount, color: lowStockCount > 0 ? '#ef4444' : '#16a34a' }}>
            {lowStockCount} {lowStockCount === 1 ? 'Item' : 'Items'}
          </span>
        </div>
      </div>

      {/* Voice Prompt Suggestions Carousel */}
      <div style={styles.promptsContainer}>
        <div style={styles.promptsScroll}>
          {samplePrompts.map((p, idx) => (
            <button 
              key={idx} 
              style={styles.promptPill}
              onClick={() => handleQuickPrompt(p.text)}
            >
              <Sparkles size={12} color="#4f46e5" style={{ marginRight: 4 }} />
              <span style={{ fontWeight: '700', color: '#4f46e5', marginRight: 4 }}>{p.label}:</span>
              <span>"{p.text}"</span>
            </button>
          ))}
        </div>
      </div>

      {/* Manual Keyboard Input Bar for Accessibility / No-Mic Environments */}
      <div style={{ padding: '0 16px 8px', flexShrink: 0 }}>
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            if (textInput.trim()) {
              const cmd = textInput.trim();
              setTextInput("");
              processVoiceCommand(cmd);
            }
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: '#ffffff',
            borderRadius: '24px',
            padding: '4px 8px 4px 16px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
          }}
        >
          <input 
            id="kirana-command-input"
            name="command"
            aria-label="Enter Kirana voice command"
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Type command (e.g. Ramesh 500 udhaar)..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: '13px',
              color: '#0f172a'
            }}
          />
          <button
            type="submit"
            disabled={!textInput.trim()}
            style={{
              border: 'none',
              background: textInput.trim() ? '#1e40af' : '#e2e8f0',
              color: '#ffffff',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: textInput.trim() ? 'pointer' : 'default',
              transition: 'all 0.2s'
            }}
          >
            <Send size={15} color={textInput.trim() ? '#ffffff' : '#94a3b8'} />
          </button>
        </form>
      </div>

      {/* Live Voice Status Card */}
      <div style={{ padding: '0 16px', flexShrink: 0 }}>
        <AnimatePresence>
          {lastTranscript && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={styles.transcriptCard}>
              <div style={styles.transcriptHeader}>
                <Radio size={14} color="#38bdf8" />
                <span>TRANSCRIPTION ({sttProvider})</span>
              </div>
              <p style={styles.transcriptText}>"{lastTranscript}"</p>
            </motion.div>
          )}

          {systemMessage && (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} style={styles.feedbackCard}>
              {systemMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Dynamic Content View */}
      <main style={styles.mainContent}>

        {/* TAB 1: LEDGER (Udhaar & Jama) */}
        {activeTab === 'ledger' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>Recent Transactions</h3>
              <span style={styles.countBadge}>{transactions.length} entries</span>
            </div>

            {transactions.length === 0 ? (
              <div style={styles.emptyView}>
                <IndianRupee size={36} color="#cbd5e1" />
                <p style={{ marginTop: 8, fontWeight: 500 }}>No entries yet.</p>
                <p style={{ fontSize: 13, color: '#94a3b8' }}>Hold the mic button below to record udhaar by voice.</p>
              </div>
            ) : (
              <div style={styles.listStack}>
                {transactions.map(item => (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} key={item.id} style={styles.listItem}>
                    <div style={{
                      ...styles.itemAvatar,
                      backgroundColor: item.type === 'JAMA' ? '#ecfdf5' : '#fef2f2',
                      color: item.type === 'JAMA' ? '#059669' : '#dc2626'
                    }}>
                      {item.customer_name ? item.customer_name.charAt(0).toUpperCase() : 'C'}
                    </div>

                    <div style={styles.itemInfo}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={styles.itemPrimary}>{item.customer_name}</span>
                        <span style={{
                          ...styles.typeTag,
                          backgroundColor: item.type === 'JAMA' ? '#d1fae5' : '#fee2e2',
                          color: item.type === 'JAMA' ? '#065f46' : '#991b1b'
                        }}>
                          {item.type}
                        </span>
                      </div>
                      <span style={styles.itemSecondary}>{item.notes || item.created_at || 'Just now'}</span>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{
                        ...styles.itemAmount,
                        color: item.type === 'JAMA' ? '#059669' : '#dc2626'
                      }}>
                        {item.type === 'JAMA' ? '+' : '-'}₹{item.amount}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INVENTORY */}
        {activeTab === 'inventory' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>Kirana Inventory</h3>
              <span style={styles.countBadge}>{inventory.length} items</span>
            </div>

            <div style={styles.listStack}>
              {inventory.map(item => {
                const isLow = item.quantity <= item.low_stock_threshold;
                return (
                  <div key={item.id} style={{ ...styles.listItem, borderLeft: isLow ? '4px solid #ef4444' : '4px solid #10b981' }}>
                    <div style={{
                      ...styles.itemAvatar,
                      backgroundColor: isLow ? '#fee2e2' : '#f1f5f9',
                      color: isLow ? '#dc2626' : '#475569'
                    }}>
                      <Package size={20} />
                    </div>

                    <div style={styles.itemInfo}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={styles.itemPrimary}>{item.item_name}</span>
                        {isLow && <span style={styles.lowStockTag}>Low Stock</span>}
                      </div>
                      <span style={styles.itemSecondary}>Alert at: {item.low_stock_threshold} {item.unit}</span>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: 17, fontWeight: '800', color: isLow ? '#dc2626' : '#0f172a' }}>
                        {item.quantity} <span style={{ fontSize: 12, fontWeight: 600 }}>{item.unit}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CUSTOMERS */}
        {activeTab === 'customers' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>Customer Ledger</h3>
              <span style={styles.countBadge}>{customers.length} accounts</span>
            </div>

            <div style={styles.listStack}>
              {customers.map(c => (
                <div key={c.id} style={styles.listItem}>
                  <div style={{ ...styles.itemAvatar, backgroundColor: '#eff6ff', color: '#2563eb' }}>
                    {c.name.charAt(0).toUpperCase()}
                  </div>

                  <div style={styles.itemInfo}>
                    <span style={styles.itemPrimary}>{c.name}</span>
                    <span style={styles.itemSecondary}>Due: ₹{c.total_balance || 0}</span>
                  </div>

                  {c.total_balance > 0 ? (
                    <button 
                      style={styles.remindButton}
                      onClick={() => sendWhatsAppReminder(c.id)}
                    >
                      <MessageCircle size={15} style={{ marginRight: 4 }} />
                      <span>WhatsApp</span>
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#10b981' }}>Settled</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: SETTINGS & BOOT ANIMATION TOGGLE */}
        {activeTab === 'settings' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>App Settings & Preferences</h3>
            </div>

            <div style={styles.listStack}>
              {/* Boot Animation Toggle Card */}
              <div style={styles.settingsCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ ...styles.itemAvatar, backgroundColor: '#eff6ff', color: '#2563eb' }}>
                      <Sparkles size={20} />
                    </div>
                    <div>
                      <span style={styles.itemPrimary}>Interactive Boot Animation</span>
                      <span style={styles.itemSecondary}>Show branded startup sequence on open</span>
                    </div>
                  </div>
                  <label style={styles.switch} htmlFor="boot-animation-toggle">
                    <input 
                      id="boot-animation-toggle"
                      name="bootAnimation"
                      aria-label="Toggle interactive boot animation"
                      type="checkbox" 
                      checked={showBootAnimation} 
                      onChange={(e) => toggleBootAnimationSetting(e.target.checked)} 
                    />
                    <span style={styles.slider}></span>
                  </label>
                </div>

                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f1f5f9', display: 'flex', gap: 8 }}>
                  <button style={styles.secondaryBtn} onClick={replayBootAnimation}>
                    <RotateCcw size={14} style={{ marginRight: 6 }} /> Replay Bootup Now
                  </button>
                </div>
              </div>

              {/* Supabase PostgreSQL Status Card */}
              <div style={styles.settingsCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ ...styles.itemAvatar, backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <CheckCircle2 size={20} />
                  </div>
                  <div>
                    <span style={styles.itemPrimary}>Supabase PostgreSQL</span>
                    <span style={styles.itemSecondary}>SQL schema table ready (`supabase_schema.sql`)</span>
                  </div>
                </div>
                <p style={{ fontSize: 12, color: '#64748b', marginTop: 10, lineHeight: 1.5 }}>
                  The backend automatically syncs every new voice transaction to the Supabase <code>transactions</code> table whenever <code>SUPABASE_URL</code> & <code>SUPABASE_KEY</code> are provided.
                </p>
              </div>

              {/* Number Recognition Info Card */}
              <div style={styles.settingsCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ ...styles.itemAvatar, backgroundColor: '#fef3c7', color: '#d97706' }}>
                    <Radio size={20} />
                  </div>
                  <div>
                    <span style={styles.itemPrimary}>Hindi Spoken Number Normalizer</span>
                    <span style={styles.itemSecondary}>Fixes "दो हज़ार पांच सौ" (2500 vs 200500)</span>
                  </div>
                </div>
                <p style={{ fontSize: 12, color: '#64748b', marginTop: 10, lineHeight: 1.5 }}>
                  Active! Resolves Devanagari numerals (हज़ार, सौ, लाख) and fixes automated STT glued numbers like 200500 ➔ ₹2,500.
                </p>
              </div>

            </div>
          </div>
        )}

      </main>

      {/* Floating Push-to-Talk / Tap-to-Talk Mic Bar */}
      <div style={styles.voiceBottomBar}>
        <div style={{ ...styles.voiceHint, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>
            {isRecording 
              ? `🔴 Listening (${speechLang})... Release or tap mic to run`
              : isProcessing 
              ? "⚡ Transcribing & executing..." 
              : "🎙️ Hold or tap mic to speak (\"Ramesh 500 udhaar\")"
            }
          </span>
          <button
            type="button"
            onClick={() => setSpeechLang(prev => prev === 'hi-IN' ? 'en-IN' : 'hi-IN')}
            style={{
              backgroundColor: 'rgba(255,255,255,0.16)',
              color: '#38bdf8',
              border: '1px solid rgba(56,189,248,0.4)',
              borderRadius: '10px',
              padding: '2px 7px',
              fontSize: '10px',
              fontWeight: '800',
              cursor: 'pointer'
            }}
            title="Switch speech language between Hindi (hi-IN) and Indian English (en-IN)"
          >
            {speechLang === 'hi-IN' ? 'HI / EN' : 'EN-IN'}
          </button>
        </div>

        <div style={styles.micAnchor}>
          {isRecording && (
            <motion.div
              style={styles.micRipple}
              animate={{ scale: [1, 2.3], opacity: [0.6, 0] }}
              transition={{ repeat: Infinity, duration: 1.2, ease: "easeOut" }}
            />
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            style={{
              ...styles.fabMic,
              backgroundColor: isRecording ? '#dc2626' : '#1e40af',
              touchAction: 'none'
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              if (isRecordingRef.current) {
                pressStartTimeRef.current = 0;
                stopRecording();
                return;
              }
              pressStartTimeRef.current = Date.now();
              startRecording();
            }}
            onPointerUp={() => {
              if (pressStartTimeRef.current === 0) return;
              const heldMs = Date.now() - pressStartTimeRef.current;
              pressStartTimeRef.current = 0;
              if (heldMs >= 280 && isRecordingRef.current) {
                stopRecording();
              }
            }}
            onPointerCancel={() => {
              pressStartTimeRef.current = 0;
            }}
            title={isRecording ? "Release or tap to stop" : "Hold or tap to speak"}
          >
            {isRecording ? <MicOff size={28} color="#ffffff" /> : <Mic size={28} color="#ffffff" />}
          </motion.button>
        </div>
      </div>

      {/* Material 3 Bottom Navigation Bar */}
      <nav style={styles.bottomNav}>
        <button 
          style={activeTab === 'ledger' ? styles.navItemActive : styles.navItem} 
          onClick={() => setActiveTab('ledger')}
        >
          <div style={activeTab === 'ledger' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <IndianRupee size={20} />
          </div>
          <span style={styles.navLabel}>Ledger</span>
        </button>

        <button 
          style={activeTab === 'inventory' ? styles.navItemActive : styles.navItem} 
          onClick={() => setActiveTab('inventory')}
        >
          <div style={activeTab === 'inventory' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <Package size={20} />
          </div>
          <span style={styles.navLabel}>Stock</span>
        </button>

        <button 
          style={activeTab === 'customers' ? styles.navItemActive : styles.navItem} 
          onClick={() => setActiveTab('customers')}
        >
          <div style={activeTab === 'customers' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <Users size={20} />
          </div>
          <span style={styles.navLabel}>Customers</span>
        </button>

        <button 
          style={activeTab === 'settings' ? styles.navItemActive : styles.navItem} 
          onClick={() => setActiveTab('settings')}
        >
          <div style={activeTab === 'settings' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <Settings size={20} />
          </div>
          <span style={styles.navLabel}>Settings</span>
        </button>
      </nav>

    </div>
  );
}

const styles = {
  appContainer: {
    width: '100%',
    maxWidth: '520px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f8fafc',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 0 40px rgba(0,0,0,0.08)'
  },

  // Bootup Animation Overlay
  bootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0f172a',
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px'
  },
  bootLogoWrapper: {
    width: '120px',
    height: '120px',
    borderRadius: '30px',
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
    border: '1px solid rgba(255,255,255,0.15)'
  },
  bootLogoImg: {
    width: '100%',
    height: '100%',
    objectFit: 'contain'
  },
  bootTitle: {
    fontSize: '28px',
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: '-0.5px',
    margin: '20px 0 6px',
    background: 'linear-gradient(135deg, #60a5fa 0%, #a855f7 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  bootSubtitle: {
    fontSize: '13px',
    fontWeight: '500',
    color: '#94a3b8',
    margin: '0 0 32px'
  },
  bootStepper: {
    width: '200px',
    height: '6px',
    borderRadius: '3px',
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
    position: 'relative'
  },
  bootProgressBar: {
    height: '100%',
    borderRadius: '3px',
    background: 'linear-gradient(90deg, #38bdf8, #818cf8)'
  },
  bootStatusText: {
    marginTop: '14px',
    fontSize: '12px',
    color: '#cbd5e1',
    fontWeight: '600'
  },
  skipBootBtn: {
    position: 'absolute',
    top: '20px',
    right: '20px',
    background: 'rgba(255,255,255,0.1)',
    color: '#94a3b8',
    border: 'none',
    borderRadius: '16px',
    padding: '6px 14px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer'
  },

  // App Bar
  topAppBar: {
    height: '58px',
    flexShrink: 0,
    backgroundColor: '#1e3a8a',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    zIndex: 30
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  appLogoMiniWrapper: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    backgroundColor: 'rgba(255,255,255,0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  appLogoMini: {
    width: '100%',
    height: '100%',
    objectFit: 'contain'
  },
  appTitle: {
    fontSize: '19px',
    fontWeight: '800',
    letterSpacing: '-0.3px',
    color: '#ffffff'
  },
  appBadge: {
    fontSize: '9px',
    fontWeight: '900',
    backgroundColor: '#38bdf8',
    color: '#0f172a',
    padding: '2px 5px',
    borderRadius: '4px',
    letterSpacing: '0.4px'
  },
  appSub: {
    display: 'block',
    fontSize: '11px',
    color: '#93c5fd',
    marginTop: '-1px'
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center'
  },
  actionIconBtn: {
    background: 'rgba(255,255,255,0.12)',
    border: 'none',
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  summaryRow: {
    flexShrink: 0,
    display: 'flex',
    gap: '12px',
    padding: '8px 16px',
    backgroundColor: '#f1f5f9'
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: '10px 14px',
    borderRadius: '14px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
    border: '1px solid #e2e8f0'
  },
  statIconDot: {
    width: '22px',
    height: '22px',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  statLabel: {
    fontSize: '11px',
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase'
  },
  statAmount: {
    display: 'block',
    fontSize: '19px',
    fontWeight: '800',
    color: '#0f172a',
    marginTop: '4px'
  },
  promptsContainer: {
    flexShrink: 0,
    padding: '4px 0 8px',
    backgroundColor: '#f1f5f9'
  },
  promptsScroll: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    padding: '0 16px',
    scrollbarWidth: 'none'
  },
  promptPill: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    border: '1px solid #c7d2fe',
    borderRadius: '20px',
    padding: '6px 12px',
    fontSize: '12px',
    color: '#1e293b',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
  },
  transcriptCard: {
    backgroundColor: '#0f172a',
    borderRadius: '12px',
    padding: '10px 14px',
    marginTop: '10px',
    boxShadow: '0 4px 10px rgba(0,0,0,0.1)'
  },
  transcriptHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '10px',
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: '0.5px'
  },
  transcriptText: {
    margin: '4px 0 0',
    color: '#f8fafc',
    fontSize: '13px',
    fontStyle: 'italic',
    lineHeight: '1.4'
  },
  feedbackCard: {
    backgroundColor: '#eff6ff',
    color: '#1e40af',
    border: '1px solid #bfdbfe',
    borderRadius: '12px',
    padding: '10px 14px',
    fontSize: '13px',
    fontWeight: '600',
    marginTop: '10px'
  },
  mainContent: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: '12px 16px 20px',
    msOverflowStyle: 'none',
    scrollbarWidth: 'none'
  },
  tabSection: {
    display: 'flex',
    flexDirection: 'column'
  },
  sectionTitleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px'
  },
  sectionHeading: {
    fontSize: '15px',
    fontWeight: '800',
    color: '#0f172a',
    margin: 0
  },
  countBadge: {
    fontSize: '11px',
    fontWeight: '600',
    color: '#64748b'
  },
  emptyView: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    textAlign: 'center',
    color: '#64748b'
  },
  listStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: '12px 14px',
    borderRadius: '14px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
  },
  settingsCard: {
    backgroundColor: '#ffffff',
    padding: '14px 16px',
    borderRadius: '16px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
  },
  itemAvatar: {
    width: '38px',
    height: '38px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '800',
    fontSize: '16px',
    flexShrink: 0
  },
  itemInfo: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  },
  itemPrimary: {
    display: 'block',
    fontSize: '14px',
    fontWeight: '700',
    color: '#0f172a',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  itemSecondary: {
    display: 'block',
    fontSize: '12px',
    color: '#64748b',
    marginTop: '2px'
  },
  typeTag: {
    fontSize: '9px',
    fontWeight: '800',
    padding: '2px 5px',
    borderRadius: '4px',
    textTransform: 'uppercase'
  },
  lowStockTag: {
    fontSize: '9px',
    fontWeight: '800',
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    padding: '2px 5px',
    borderRadius: '4px'
  },
  itemAmount: {
    fontSize: '16px',
    fontWeight: '800'
  },
  remindButton: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#25D366',
    color: '#ffffff',
    border: 'none',
    borderRadius: '18px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(37,211,102,0.3)'
  },
  secondaryBtn: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: '10px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer'
  },

  // Toggle Switch
  switch: {
    position: 'relative',
    display: 'inline-block',
    width: '46px',
    height: '26px'
  },
  slider: {
    position: 'absolute',
    cursor: 'pointer',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#cbd5e1',
    transition: '.3s',
    borderRadius: '34px'
  },

  // Docked Push-to-Talk Mic Bar (never overlaps scrolled cards or pushes nav offscreen)
  voiceBottomBar: {
    flexShrink: 0,
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '8px 12px 10px',
    backgroundColor: '#f8fafc',
    borderTop: '1px solid #e2e8f0',
    zIndex: 25
  },
  voiceHint: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    color: '#f8fafc',
    fontSize: '11px',
    fontWeight: '600',
    padding: '5px 12px',
    borderRadius: '20px',
    marginBottom: '8px',
    maxWidth: '100%',
    boxShadow: '0 2px 6px rgba(0,0,0,0.12)'
  },
  micAnchor: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  micRipple: {
    position: 'absolute',
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    backgroundColor: '#dc2626',
    zIndex: 0
  },
  fabMic: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    boxShadow: '0 6px 18px -2px rgba(30, 64, 175, 0.45)'
  },

  // Material 3 Bottom Navigation
  bottomNav: {
    flexShrink: 0,
    minHeight: '62px',
    paddingBottom: 'env(safe-area-inset-bottom, 0px)',
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    zIndex: 20,
    boxShadow: '0 -2px 10px rgba(0,0,0,0.03)'
  },
  navItem: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#64748b'
  },
  navItemActive: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#1e40af'
  },
  navIconWrap: {
    width: '44px',
    height: '26px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '16px'
  },
  navIconActiveWrap: {
    width: '44px',
    height: '26px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '16px',
    backgroundColor: '#dbeafe',
    color: '#1e40af'
  },
  navLabel: {
    fontSize: '11px',
    fontWeight: '700',
    marginTop: '3px'
  }
};
