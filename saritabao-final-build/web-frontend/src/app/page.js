'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Send, Package, IndianRupee, Volume2, VolumeX,
  Users, ShoppingBag, MessageCircle, ShieldAlert, Sparkles,
  Radio, Settings, RotateCcw, CheckCircle2, Camera, X, BellRing, Database, KeyRound
} from 'lucide-react';

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function SaritabaoPage() {
  const [activeTab, setActiveTab] = useState('ledger');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const [transactions, setTransactions] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [activeAlertIndex, setActiveAlertIndex] = useState(0);
  const [stats, setStats] = useState({ total_sales_amount: 0, total_pending_udhaar: 0, total_sales_count: 0 });
  const [groqConfigured, setGroqConfigured] = useState(false);

  const [systemMessage, setSystemMessage] = useState('');
  const [soundboxMuted, setSoundboxMuted] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [sttProvider, setSttProvider] = useState('Qwen3.8-27B + SQLite');
  const [textInput, setTextInput] = useState('');
  const [attachedImage, setAttachedImage] = useState('');
  const [speechLang, setSpeechLang] = useState('hi-IN');
  const [customGroqKey, setCustomGroqKey] = useState('');

  // Bootup animation
  const [showBootAnimation, setShowBootAnimation] = useState(true);
  const [isBooting, setIsBooting] = useState(true);
  const [bootStep, setBootStep] = useState(0);

  const samplePrompts = [
    { label: 'Sales', text: 'Kitna bikha hai?' },
    { label: 'Sugar Qty', text: 'Cheeni kitna quantity bacha hai?' },
    { label: 'Alerts', text: 'Low stock alerts dikhao' },
    { label: 'Sale', text: 'Becha 2 packet Maggi' },
    { label: 'Udhaar', text: 'Ramesh bhai ne 500 ka udhaar liya' },
    { label: 'Restock', text: 'Add 20 packets sugar' },
  ];

  // MediaRecorder + WebSpeech fallback refs
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const webSpeechResultRef = useRef('');
  const isRecordingRef = useRef(false);
  const pressStartTimeRef = useRef(0);
  const fileInputRef = useRef(null);
  const voicesRef = useRef([]);

  useEffect(() => {
    const savedBoot = localStorage.getItem('saritabao_boot_enabled');
    if (savedBoot === 'false') {
      setShowBootAnimation(false);
      setIsBooting(false);
    }
    const savedKey = localStorage.getItem('saritabao_groq_key') || '';
    setCustomGroqKey(savedKey);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices() || [];
      };
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    }
  }, []);

  useEffect(() => {
    fetchSnapshot();
  }, []);

  useEffect(() => {
    if (!isBooting) return;
    const t1 = setTimeout(() => setBootStep(1), 750);
    const t2 = setTimeout(() => setBootStep(2), 1650);
    const t3 = setTimeout(() => setBootStep(3), 2550);
    const t4 = setTimeout(() => setIsBooting(false), 3400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [isBooting]);

  // Rotate random Kirana low-stock alerts every 9 seconds
  useEffect(() => {
    if (alerts.length <= 1) return;
    const timer = setInterval(() => {
      setActiveAlertIndex((prev) => {
        if (alerts.length <= 1) return 0;
        const next = Math.floor(Math.random() * alerts.length);
        return next === prev ? (prev + 1) % alerts.length : next;
      });
    }, 9000);
    return () => clearInterval(timer);
  }, [alerts]);

  const applySnapshot = (snap) => {
    if (!snap) return;
    if (snap.transactions) setTransactions(snap.transactions);
    if (snap.inventory) setInventory(snap.inventory);
    if (snap.customers) setCustomers(snap.customers);
    if (snap.alerts) setAlerts(snap.alerts);
    if (snap.stats) setStats(snap.stats);
    if (typeof snap.groq_configured === 'boolean') setGroqConfigured(snap.groq_configured);
  };

  const fetchSnapshot = async () => {
    try {
      const res = await fetch('/api/snapshot', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        applySnapshot(data);
      }
    } catch (err) {
      console.error('Failed to fetch SQLite snapshot:', err);
    }
  };

  const triggerRandomAlert = async () => {
    try {
      const res = await fetch('/api/alerts', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.alerts) setAlerts(data.alerts);
        if (data.featured_random_alert) {
          setSystemMessage(data.featured_random_alert.message);
          speakSoundbox(data.featured_random_alert.hindi_hint);
        }
      }
    } catch (e) {
      console.warn('Alert fetch error:', e);
    }
  };

  const pickHindiFemaleVoice = () => {
    const list =
      voicesRef.current.length > 0
        ? voicesRef.current
        : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices()
        : [];
    if (!list || list.length === 0) return null;

    const femaleHints = ['swara', 'kalpana', 'lekha', 'google हिन्दी', 'hindi', 'female', 'heera', 'neerja', 'aditi', 'raveena', 'priya'];
    const hiVoices = list.filter((v) => v.lang && v.lang.toLowerCase().startsWith('hi'));

    for (const hint of femaleHints) {
      const match = hiVoices.find((v) => v.name.toLowerCase().includes(hint));
      if (match) return match;
    }
    if (hiVoices.length > 0) return hiVoices[0];

    const enInFemale = list.find(
      (v) =>
        v.lang &&
        v.lang.toLowerCase().includes('in') &&
        femaleHints.some((h) => v.name.toLowerCase().includes(h))
    );
    return enInFemale || null;
  };

  const unlockSoundboxAudio = () => {
    if (soundboxMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const primer = new SpeechSynthesisUtterance('');
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
    } catch {}
  };

  const speakSoundbox = (text) => {
    if (soundboxMuted || typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    const cleanSpeech = text.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    if (!cleanSpeech) return;

    window.speechSynthesis.cancel();
    setTimeout(() => {
      const utterance = new SpeechSynthesisUtterance(cleanSpeech);
      const selectedVoice = pickHindiFemaleVoice();
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang || 'hi-IN';
      } else {
        utterance.lang = 'hi-IN';
      }
      utterance.rate = 0.98;
      utterance.pitch = 1.08;
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    }, 45);
  };

  const toggleBootAnimationSetting = (enabled) => {
    setShowBootAnimation(enabled);
    localStorage.setItem('saritabao_boot_enabled', enabled ? 'true' : 'false');
  };

  const saveCustomGroqKey = (val) => {
    setCustomGroqKey(val);
    localStorage.setItem('saritabao_groq_key', val);
  };

  const resetDemoDatabase = async () => {
    setIsProcessing(true);
    try {
      const res = await fetch('/api/snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      if (res.ok) {
        const data = await res.json();
        applySnapshot(data);
        setSystemMessage(data.message || '🔄 Demo Kirana SQLite DB reset!');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setAttachedImage(compressed);
      setSystemMessage('📸 Image attached! Speak or type what you want Qwen AI to do with it.');
    } catch {
      setSystemMessage('⚠️ Could not read image file.');
    } finally {
      e.target.value = '';
    }
  };

  const submitCommand = async (text, imageOverride = null) => {
    const imgToSend = imageOverride !== null ? imageOverride : attachedImage;
    if (!text && !imgToSend) return;

    unlockSoundboxAudio();
    setIsProcessing(true);
    setSystemMessage(imgToSend ? '👁️ Qwen3.8-27B reading image + checking SQLite...' : '⚡ Querying SQLite via Saritabao AI...');

    try {
      const res = await fetch('/api/command', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(customGroqKey ? { 'x-groq-key': customGroqKey } : {}),
        },
        body: JSON.stringify({ text, imageBase64: imgToSend, groqKey: customGroqKey }),
      });
      const data = await res.json();
      if (data.provider) setSttProvider(data.provider);
      if (data.transcription) setLastTranscript(data.transcription);
      if (data.message) setSystemMessage(data.message);
      if (data.soundbox_text || data.message) speakSoundbox(data.soundbox_text || data.message);
      if (data.snapshot) applySnapshot(data.snapshot);
      if (imgToSend) setAttachedImage('');
    } catch (err) {
      setSystemMessage(`❌ Request failed: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const startRecording = async () => {
    if (isRecordingRef.current) return;
    isRecordingRef.current = true;
    setIsRecording(true);
    setIsProcessing(false);
    setLastTranscript('');
    webSpeechResultRef.current = '';
    audioChunksRef.current = [];
    setSystemMessage('🔴 Recording voice... Speak in Hindi, Hinglish or English');

    const hasGroq = groqConfigured || Boolean(customGroqKey.trim());

    // Start WebSpeech fallback alongside only if Groq Whisper isn't configured
    if (!hasGroq) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        if (recognitionRef.current) {
          try { recognitionRef.current.abort(); } catch {}
        }
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = speechLang;
        recognition.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0]?.transcript || '';
          }
          if (combined.trim()) {
            webSpeechResultRef.current = combined.trim();
            setLastTranscript(combined.trim());
          }
        };
        recognition.onerror = () => {};
        try {
          recognition.start();
          recognitionRef.current = recognition;
        } catch {}
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!isRecordingRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        uploadVoiceAudio(blob, recorder.mimeType || 'audio/webm');
      };

      recorder.start(100);
      mediaRecorderRef.current = recorder;
    } catch (err) {
      console.warn('Microphone capture error:', err);
      if (!recognitionRef.current) {
        isRecordingRef.current = false;
        setIsRecording(false);
        setSystemMessage('⚠️ Microphone permission needed. Click the lock/mic icon in browser bar to allow.');
      }
    }
  };

  const stopRecording = () => {
    if (!isRecordingRef.current) return;
    unlockSoundboxAudio();
    isRecordingRef.current = false;
    setIsRecording(false);
    setIsProcessing(true);
    setSystemMessage('⚡ Transcribing with Groq Whisper & querying SQLite...');

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
        return;
      } catch {}
    }

    // Fallback if MediaRecorder didn't initialize
    setTimeout(() => {
      const hint = webSpeechResultRef.current.trim();
      if (hint) {
        submitCommand(hint);
      } else {
        setIsProcessing(false);
        setSystemMessage('❌ No audio recorded. Check mic permissions or type below.');
      }
    }, 350);
  };

  const uploadVoiceAudio = async (audioBlob, mimeType) => {
    setIsProcessing(true);
    try {
      const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
      const formData = new FormData();
      formData.append('audio', audioBlob, `recording.${ext}`);
      formData.append('textHint', webSpeechResultRef.current.trim());
      if (attachedImage) formData.append('imageBase64', attachedImage);
      if (customGroqKey) formData.append('groqKey', customGroqKey);

      const res = await fetch('/api/voice', {
        method: 'POST',
        headers: customGroqKey ? { 'x-groq-key': customGroqKey } : {},
        body: formData,
      });

      const data = await res.json();
      if (data.provider) setSttProvider(data.provider);
      if (data.transcription) setLastTranscript(data.transcription);
      if (data.message) setSystemMessage(data.message);
      if (data.soundbox_text) speakSoundbox(data.soundbox_text);
      if (data.snapshot) applySnapshot(data.snapshot);
      if (attachedImage && data.status === 'success') setAttachedImage('');
    } catch (err) {
      setSystemMessage(`❌ Voice upload error: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const sendWhatsAppReminder = async (custId) => {
    try {
      const res = await fetch(`/api/reminders?customer_id=${custId}`);
      const data = await res.json();
      if (data.whatsapp_url) window.open(data.whatsapp_url, '_blank');
    } catch {
      setSystemMessage('⚠️ Could not generate WhatsApp reminder.');
    }
  };

  const currentBannerAlert = alerts[activeAlertIndex] || alerts[0] || null;
  const totalSalesAmount = Math.round(stats.total_sales_amount || 0);
  const totalPendingUdhaar = Math.round(
    customers.reduce((sum, c) => sum + (c.total_balance || 0), 0)
  );

  return (
    <div style={styles.appContainer}>
      {/* Bootup Splash */}
      <AnimatePresence>
        {isBooting && showBootAnimation && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.65, ease: 'easeInOut' }}
            style={styles.bootOverlay}
          >
            <motion.div
              initial={{ scale: 0.5, rotate: -10, opacity: 0 }}
              animate={{ scale: [0.5, 1.1, 1], rotate: [-10, 5, 0], opacity: 1 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              style={styles.bootLogoWrapper}
            >
              <img src="/logo.png" alt="Saritabao Logo" style={styles.bootLogoImg} />
            </motion.div>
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
              Multimodal Kirana AI • Qwen3.8 + SQLite
            </motion.p>
            <div style={styles.bootStepper}>
              <motion.div
                initial={{ width: '0%' }}
                animate={{
                  width:
                    bootStep === 0
                      ? '15%'
                      : bootStep === 1
                      ? '40%'
                      : bootStep === 2
                      ? '75%'
                      : '100%',
                }}
                transition={{ duration: 0.65, ease: 'easeInOut' }}
                style={styles.bootProgressBar}
              />
            </div>
            <div style={styles.bootStatusText}>
              {bootStep === 0 && '⚡ Loading SQLite Kirana Ledger...'}
              {bootStep === 1 && '🎙️ Connecting Groq Whisper STT...'}
              {bootStep === 2 && '👁️ Initializing Qwen3.8-27B Vision & Tools...'}
              {bootStep >= 3 && '✨ Dukaan Sahayak Ready!'}
            </div>
            <button type="button" style={styles.skipBootBtn} onClick={() => setIsBooting(false)}>
              Skip
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top App Bar */}
      <header style={styles.topAppBar}>
        <div style={styles.headerLeft}>
          <div style={styles.appLogoMiniWrapper}>
            <img src="/logo.png" alt="Logo" style={styles.appLogoMini} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={styles.appTitle}>Saritabao</span>
              <span style={styles.appBadge}>QWEN + SQLITE</span>
            </div>
            <span style={styles.appSub}>Multimodal Voice & Image Kirana AI</span>
          </div>
        </div>

        <div style={styles.headerRight}>
          <button
            type="button"
            style={styles.actionIconBtn}
            onClick={triggerRandomAlert}
            title="Check random low-stock alert"
          >
            <BellRing size={17} color={alerts.length > 0 ? '#fbbf24' : '#cbd5e1'} />
          </button>
          <button
            type="button"
            style={{ ...styles.actionIconBtn, marginLeft: 6 }}
            onClick={() => setSoundboxMuted(!soundboxMuted)}
            title="Toggle Soundbox Voice"
          >
            {soundboxMuted ? <VolumeX size={18} color="#94a3b8" /> : <Volume2 size={18} color="#22c55e" />}
          </button>
          <button
            type="button"
            style={{ ...styles.actionIconBtn, marginLeft: 6 }}
            onClick={() => setActiveTab(activeTab === 'settings' ? 'ledger' : 'settings')}
            title="Settings"
          >
            <Settings size={18} color={activeTab === 'settings' ? '#38bdf8' : '#ffffff'} />
          </button>
        </div>
      </header>

      {/* Summary Cards (Bikri + Udhaar + Alerts) */}
      <div style={styles.summaryRow}>
        <div style={styles.summaryCard}>
          <span style={styles.statLabel}>Aaj Ki Bikri</span>
          <span style={{ ...styles.statAmount, color: '#059669' }}>₹{totalSalesAmount.toLocaleString('en-IN')}</span>
        </div>
        <div style={styles.summaryCard}>
          <span style={styles.statLabel}>Pending Udhaar</span>
          <span style={styles.statAmount}>₹{totalPendingUdhaar.toLocaleString('en-IN')}</span>
        </div>
        <div
          style={{ ...styles.summaryCard, cursor: 'pointer' }}
          onClick={() => setActiveTab('inventory')}
        >
          <span style={styles.statLabel}>Low Stock</span>
          <span style={{ ...styles.statAmount, color: alerts.length > 0 ? '#dc2626' : '#16a34a' }}>
            {alerts.length} {alerts.length === 1 ? 'Item' : 'Items'}
          </span>
        </div>
      </div>

      {/* Random / Rotating Live Low-Stock Alert Strip */}
      {currentBannerAlert && (
        <div style={styles.alertTickerWrap}>
          <button
            type="button"
            onClick={() => {
              setSystemMessage(`${currentBannerAlert.message} — Tap mic & say "Add 10 ${currentBannerAlert.unit} ${currentBannerAlert.item_name.split('(')[0].trim()}"`);
              speakSoundbox(currentBannerAlert.hindi_hint);
            }}
            style={styles.alertTickerBtn}
          >
            <ShieldAlert size={14} color="#dc2626" style={{ flexShrink: 0 }} />
            <span style={styles.alertTickerText}>{currentBannerAlert.message}</span>
            <span style={styles.alertCountPill}>{alerts.length} Alerts</span>
          </button>
        </div>
      )}

      {/* Quick Kirana Voice Prompts */}
      <div style={styles.promptsContainer}>
        <div style={styles.promptsScroll}>
          {samplePrompts.map((p, idx) => (
            <button
              key={idx}
              type="button"
              style={styles.promptPill}
              onClick={() => {
                setLastTranscript(p.text);
                submitCommand(p.text);
              }}
            >
              <Sparkles size={11} color="#4f46e5" style={{ marginRight: 4 }} />
              <span style={{ fontWeight: '700', color: '#4f46e5', marginRight: 4 }}>{p.label}:</span>
              <span>"{p.text}"</span>
            </button>
          ))}
        </div>
      </div>

      {/* Multimodal Input Bar: Image Upload + Text Command */}
      <div style={{ padding: '0 14px 6px', flexShrink: 0, backgroundColor: '#f1f5f9' }}>
        {attachedImage && (
          <div style={styles.imagePreviewRow}>
            <img src={attachedImage} alt="Attached Kirana photo" style={styles.imageThumb} />
            <div style={{ flex: 1, fontSize: 11, color: '#334155', fontWeight: 600 }}>
              📸 Image ready for Qwen3.8-27B (add voice/text or hit Send)
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage('')}
              style={styles.removeImgBtn}
              title="Remove image"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cmd = textInput.trim();
            if (cmd || attachedImage) {
              setTextInput('');
              submitCommand(cmd);
            }
          }}
          style={styles.inputForm}
        >
          <input
            ref={fileInputRef}
            id="kirana-image-input"
            name="image"
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={handleImagePick}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={styles.camBtn}
            title="Attach product, khata page, or bill image for Qwen AI"
          >
            <Camera size={17} color="#1e40af" />
          </button>

          <input
            id="kirana-command-input"
            name="command"
            aria-label="Ask or command Saritabao"
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Ask DB or scan photo (e.g. Kitna bikha hai?)..."
            style={styles.textInputEl}
          />

          <button
            type="submit"
            disabled={!textInput.trim() && !attachedImage}
            style={{
              ...styles.sendBtn,
              backgroundColor: textInput.trim() || attachedImage ? '#1e40af' : '#e2e8f0',
              cursor: textInput.trim() || attachedImage ? 'pointer' : 'default',
            }}
          >
            <Send size={14} color={textInput.trim() || attachedImage ? '#ffffff' : '#94a3b8'} />
          </button>
        </form>
      </div>

      {/* Live AI Transcript & SQLite Response Banner */}
      <div style={{ padding: '0 14px', flexShrink: 0 }}>
        <AnimatePresence>
          {lastTranscript && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={styles.transcriptCard}
            >
              <div style={styles.transcriptHeader}>
                <Radio size={12} color="#38bdf8" />
                <span>{sttProvider}</span>
              </div>
              <p style={styles.transcriptText}>"{lastTranscript}"</p>
            </motion.div>
          )}
          {systemMessage && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={styles.feedbackCard}>
              {systemMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Scrollable Tab Content */}
      <main style={styles.mainContent}>
        {activeTab === 'ledger' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>SQLite Transactions</h3>
              <span style={styles.countBadge}>{transactions.length} entries</span>
            </div>
            <div style={styles.listStack}>
              {transactions.map((tx) => (
                <div key={tx.id} style={styles.listItem}>
                  <div
                    style={{
                      ...styles.itemAvatar,
                      backgroundColor:
                        tx.type === 'SALE' ? '#eff6ff' : tx.type === 'JAMA' ? '#ecfdf5' : '#fef2f2',
                      color: tx.type === 'SALE' ? '#1d4ed8' : tx.type === 'JAMA' ? '#059669' : '#dc2626',
                    }}
                  >
                    {tx.customer_name ? tx.customer_name.charAt(0).toUpperCase() : 'K'}
                  </div>
                  <div style={{ ...styles.itemInfo, marginLeft: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={styles.itemPrimary}>{tx.customer_name}</span>
                      <span
                        style={{
                          ...styles.typeTag,
                          backgroundColor:
                            tx.type === 'SALE' ? '#dbeafe' : tx.type === 'JAMA' ? '#d1fae5' : '#fee2e2',
                          color: tx.type === 'SALE' ? '#1e40af' : tx.type === 'JAMA' ? '#047857' : '#b91c1c',
                        }}
                      >
                        {tx.type}
                      </span>
                    </div>
                    <span style={styles.itemSecondary}>
                      {tx.item_name ? `${tx.item_name} • ` : ''}
                      {tx.notes}
                    </span>
                  </div>
                  <span
                    style={{
                      ...styles.itemAmount,
                      color: tx.type === 'UDHAAR' ? '#dc2626' : '#059669',
                    }}
                  >
                    {tx.type === 'UDHAAR' ? '-' : '+'}₹{Math.round(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>Kirana Stock (SQLite)</h3>
              <span style={styles.countBadge}>{inventory.length} items</span>
            </div>
            <div style={styles.listStack}>
              {inventory.map((item) => {
                const isCritical = item.quantity <= 3;
                const isLow = item.quantity <= item.low_stock_threshold;
                return (
                  <div
                    key={item.id}
                    style={{
                      ...styles.listItem,
                      borderColor: isCritical ? '#fca5a5' : isLow ? '#fde68a' : '#e2e8f0',
                    }}
                  >
                    <div
                      style={{
                        ...styles.itemAvatar,
                        backgroundColor: isLow ? '#fef2f2' : '#f0fdf4',
                        color: isLow ? '#dc2626' : '#16a34a',
                      }}
                    >
                      <ShoppingBag size={17} />
                    </div>
                    <div style={{ ...styles.itemInfo, marginLeft: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={styles.itemPrimary}>{item.item_name}</span>
                        {isLow && (
                          <span style={styles.lowStockTag}>
                            {isCritical ? 'CRITICAL' : 'LOW STOCK'}
                          </span>
                        )}
                      </div>
                      <span style={styles.itemSecondary}>
                        ₹{item.price_per_unit}/{item.unit} • Alert below {item.low_stock_threshold}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          color: isLow ? '#dc2626' : '#0f172a',
                        }}
                      >
                        {item.quantity} {item.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'customers' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>Customer Khata</h3>
              <span style={styles.countBadge}>{customers.length} accounts</span>
            </div>
            <div style={styles.listStack}>
              {customers.map((c) => (
                <div key={c.id} style={styles.listItem}>
                  <div style={{ ...styles.itemAvatar, backgroundColor: '#eff6ff', color: '#1d4ed8' }}>
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ ...styles.itemInfo, marginLeft: 10 }}>
                    <span style={styles.itemPrimary}>{c.name}</span>
                    <span style={styles.itemSecondary}>
                      Pending Udhaar:{' '}
                      <strong style={{ color: c.total_balance > 0 ? '#dc2626' : '#16a34a' }}>
                        ₹{Math.round(c.total_balance)}
                      </strong>
                    </span>
                  </div>
                  {c.total_balance > 0 && (
                    <button
                      type="button"
                      style={styles.remindButton}
                      onClick={() => sendWhatsAppReminder(c.id)}
                    >
                      <MessageCircle size={13} style={{ marginRight: 4 }} /> Remind
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div style={styles.tabSection}>
            <div style={styles.sectionTitleRow}>
              <h3 style={styles.sectionHeading}>AI & SQLite Settings</h3>
            </div>
            <div style={styles.listStack}>
              <div style={styles.settingsCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ ...styles.itemAvatar, backgroundColor: '#dcfce7', color: '#16a34a' }}>
                    <Database size={18} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <span style={styles.itemPrimary}>Next.js SQLite Engine</span>
                    <span style={styles.itemSecondary}>
                      Live DB ({inventory.length} items, {transactions.length} transactions)
                    </span>
                  </div>
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <button type="button" style={styles.secondaryBtn} onClick={resetDemoDatabase}>
                    <RotateCcw size={13} style={{ marginRight: 6 }} /> Reset Demo Data
                  </button>
                </div>
              </div>

              <div style={styles.settingsCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ ...styles.itemAvatar, backgroundColor: '#eff6ff', color: '#1d4ed8' }}>
                    <KeyRound size={18} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <span style={styles.itemPrimary}>
                      Groq Multimodal ({groqConfigured || customGroqKey ? 'Active' : 'Offline Mode'})
                    </span>
                    <span style={styles.itemSecondary}>
                      Uses whisper-large-v3-turbo + qwen/qwen3.8-27b
                    </span>
                  </div>
                </div>
                {!groqConfigured && (
                  <input
                    id="groq-key-override"
                    name="groqKey"
                    type="password"
                    value={customGroqKey}
                    onChange={(e) => saveCustomGroqKey(e.target.value)}
                    placeholder="Optional Groq API key (if server env unset)"
                    style={{
                      width: '100%',
                      marginTop: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 12,
                    }}
                  />
                )}
              </div>

              <div style={styles.settingsCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ ...styles.itemAvatar, backgroundColor: '#fef3c7', color: '#d97706' }}>
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <span style={styles.itemPrimary}>Interactive Boot Animation</span>
                      <span style={styles.itemSecondary}>Show startup splash on open</span>
                    </div>
                  </div>
                  <input
                    id="boot-animation-toggle"
                    name="bootAnimation"
                    type="checkbox"
                    checked={showBootAnimation}
                    onChange={(e) => toggleBootAnimationSetting(e.target.checked)}
                    style={{ width: 20, height: 20, cursor: 'pointer' }}
                  />
                </div>
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    style={styles.secondaryBtn}
                    onClick={() => {
                      setBootStep(0);
                      setIsBooting(true);
                    }}
                  >
                    <RotateCcw size={13} style={{ marginRight: 6 }} /> Replay Bootup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Docked Voice Mic Footer */}
      <div style={styles.voiceBottomBar}>
        <div style={styles.voiceHint}>
          <span>
            {isRecording
              ? '🔴 Recording... Release or tap to send to Groq Whisper + Qwen'
              : isProcessing
              ? '⚡ Processing with Qwen + SQLite...'
              : '🎙️ Hold or tap mic ("Kitna bikha hai?" / "Sugar stock")'}
          </span>
          {!(groqConfigured || customGroqKey) && (
            <button
              type="button"
              onClick={() => setSpeechLang((prev) => (prev === 'hi-IN' ? 'en-IN' : 'hi-IN'))}
              style={styles.langPill}
            >
              {speechLang === 'hi-IN' ? 'HI' : 'EN'}
            </button>
          )}
        </div>

        <div style={styles.micAnchor}>
          {isRecording && (
            <motion.div
              style={styles.micRipple}
              animate={{ scale: [1, 2.2], opacity: [0.6, 0] }}
              transition={{ repeat: Infinity, duration: 1.2, ease: 'easeOut' }}
            />
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            style={{
              ...styles.fabMic,
              backgroundColor: isRecording ? '#dc2626' : '#1e40af',
              touchAction: 'none',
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
              const held = Date.now() - pressStartTimeRef.current;
              pressStartTimeRef.current = 0;
              if (held >= 280 && isRecordingRef.current) {
                stopRecording();
              }
            }}
            onPointerCancel={() => {
              pressStartTimeRef.current = 0;
            }}
            title={isRecording ? 'Release or tap to stop' : 'Hold or tap to speak'}
          >
            {isRecording ? <MicOff size={24} color="#ffffff" /> : <Mic size={24} color="#ffffff" />}
          </motion.button>
        </div>
      </div>

      {/* Material 3 Bottom Navigation Bar */}
      <nav style={styles.bottomNav}>
        <button
          type="button"
          style={activeTab === 'ledger' ? styles.navItemActive : styles.navItem}
          onClick={() => setActiveTab('ledger')}
        >
          <div style={activeTab === 'ledger' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <IndianRupee size={19} />
          </div>
          <span style={styles.navLabel}>Ledger</span>
        </button>
        <button
          type="button"
          style={activeTab === 'inventory' ? styles.navItemActive : styles.navItem}
          onClick={() => setActiveTab('inventory')}
        >
          <div style={activeTab === 'inventory' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <Package size={19} />
          </div>
          <span style={styles.navLabel}>Stock</span>
        </button>
        <button
          type="button"
          style={activeTab === 'customers' ? styles.navItemActive : styles.navItem}
          onClick={() => setActiveTab('customers')}
        >
          <div style={activeTab === 'customers' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <Users size={19} />
          </div>
          <span style={styles.navLabel}>Customers</span>
        </button>
        <button
          type="button"
          style={activeTab === 'settings' ? styles.navItemActive : styles.navItem}
          onClick={() => setActiveTab('settings')}
        >
          <div style={activeTab === 'settings' ? styles.navIconActiveWrap : styles.navIconWrap}>
            <Settings size={19} />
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
    boxShadow: '0 0 40px rgba(0,0,0,0.08)',
  },
  bootOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#0f172a',
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  bootLogoWrapper: {
    width: 108,
    height: 108,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid rgba(255,255,255,0.15)',
  },
  bootLogoImg: { width: '100%', height: '100%', objectFit: 'contain' },
  bootTitle: { fontSize: 28, fontWeight: 900, color: '#ffffff', margin: '18px 0 4px' },
  bootSubtitle: { fontSize: 13, color: '#94a3b8', margin: '0 0 28px' },
  bootStepper: { width: 200, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  bootProgressBar: { height: '100%', borderRadius: 3, background: 'linear-gradient(90deg, #38bdf8, #818cf8)' },
  bootStatusText: { marginTop: 14, fontSize: 12, color: '#cbd5e1', fontWeight: 600 },
  skipBootBtn: {
    position: 'absolute',
    top: 18,
    right: 18,
    background: 'rgba(255,255,255,0.12)',
    color: '#cbd5e1',
    border: 'none',
    borderRadius: 16,
    padding: '6px 14px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  topAppBar: {
    height: 56,
    flexShrink: 0,
    backgroundColor: '#1e3a8a',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 14px',
    zIndex: 30,
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 10 },
  appLogoMiniWrapper: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appLogoMini: { width: '100%', height: '100%', objectFit: 'contain' },
  appTitle: { fontSize: 18, fontWeight: 800, color: '#ffffff' },
  appBadge: { fontSize: 9, fontWeight: 900, backgroundColor: '#38bdf8', color: '#0f172a', padding: '2px 5px', borderRadius: 4 },
  appSub: { display: 'block', fontSize: 10, color: '#93c5fd' },
  headerRight: { display: 'flex', alignItems: 'center' },
  actionIconBtn: {
    background: 'rgba(255,255,255,0.12)',
    border: 'none',
    width: 34,
    height: 34,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  summaryRow: { flexShrink: 0, display: 'flex', gap: 8, padding: '8px 14px 6px', backgroundColor: '#f1f5f9' },
  summaryCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: '8px 10px',
    borderRadius: 12,
    border: '1px solid #e2e8f0',
  },
  statLabel: { display: 'block', fontSize: 10, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' },
  statAmount: { display: 'block', fontSize: 16, fontWeight: 800, color: '#0f172a', marginTop: 2 },
  alertTickerWrap: { flexShrink: 0, padding: '0 14px 6px', backgroundColor: '#f1f5f9' },
  alertTickerBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: 10,
    padding: '6px 10px',
    cursor: 'pointer',
    textAlign: 'left',
  },
  alertTickerText: { flex: 1, fontSize: 12, fontWeight: 700, color: '#991b1b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  alertCountPill: { fontSize: 10, fontWeight: 800, backgroundColor: '#dc2626', color: '#ffffff', padding: '2px 6px', borderRadius: 8 },
  promptsContainer: { flexShrink: 0, padding: '2px 0 6px', backgroundColor: '#f1f5f9' },
  promptsScroll: { display: 'flex', gap: 6, overflowX: 'auto', padding: '0 14px' },
  promptPill: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    border: '1px solid #c7d2fe',
    borderRadius: 18,
    padding: '5px 10px',
    fontSize: 11,
    color: '#1e293b',
    cursor: 'pointer',
  },
  imagePreviewRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: 12,
    padding: '6px 8px',
    marginBottom: 6,
  },
  imageThumb: { width: 38, height: 38, borderRadius: 8, objectFit: 'cover' },
  removeImgBtn: {
    background: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '50%',
    width: 24,
    height: 24,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  inputForm: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: '4px 6px',
    border: '1px solid #cbd5e1',
    gap: 6,
  },
  camBtn: {
    border: 'none',
    backgroundColor: '#eff6ff',
    borderRadius: '50%',
    width: 32,
    height: 32,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  },
  textInputEl: { flex: 1, border: 'none', outline: 'none', fontSize: 13, color: '#0f172a', minWidth: 0 },
  sendBtn: {
    border: 'none',
    borderRadius: '50%',
    width: 32,
    height: 32,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  transcriptCard: { backgroundColor: '#0f172a', borderRadius: 10, padding: '8px 12px', marginTop: 6 },
  transcriptHeader: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 800, color: '#38bdf8' },
  transcriptText: { margin: '3px 0 0', color: '#f8fafc', fontSize: 12, fontStyle: 'italic' },
  feedbackCard: {
    backgroundColor: '#eff6ff',
    color: '#1e40af',
    border: '1px solid #bfdbfe',
    borderRadius: 10,
    padding: '8px 12px',
    fontSize: 12,
    fontWeight: 600,
    marginTop: 6,
    lineHeight: 1.4,
  },
  mainContent: { flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 14px 16px' },
  tabSection: { display: 'flex', flexDirection: 'column' },
  sectionTitleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionHeading: { fontSize: 14, fontWeight: 800, color: '#0f172a', margin: 0 },
  countBadge: { fontSize: 11, fontWeight: 600, color: '#64748b' },
  listStack: { display: 'flex', flexDirection: 'column', gap: 8 },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: '10px 12px',
    borderRadius: 12,
    border: '1px solid #e2e8f0',
  },
  settingsCard: { backgroundColor: '#ffffff', padding: '12px 14px', borderRadius: 14, border: '1px solid #e2e8f0' },
  itemAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    fontSize: 15,
    flexShrink: 0,
  },
  itemInfo: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  itemPrimary: { display: 'block', fontSize: 13, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  itemSecondary: { display: 'block', fontSize: 11, color: '#64748b', marginTop: 2 },
  typeTag: { fontSize: 9, fontWeight: 800, padding: '2px 5px', borderRadius: 4, textTransform: 'uppercase' },
  lowStockTag: { fontSize: 9, fontWeight: 800, backgroundColor: '#fee2e2', color: '#b91c1c', padding: '2px 5px', borderRadius: 4 },
  itemAmount: { fontSize: 15, fontWeight: 800, marginLeft: 8 },
  remindButton: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#25D366',
    color: '#ffffff',
    border: 'none',
    borderRadius: 16,
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  secondaryBtn: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    padding: '6px 10px',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  voiceBottomBar: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '6px 12px 8px',
    backgroundColor: '#f8fafc',
    borderTop: '1px solid #e2e8f0',
    zIndex: 25,
  },
  voiceHint: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: 600,
    padding: '4px 12px',
    borderRadius: 16,
    marginBottom: 6,
    maxWidth: '100%',
  },
  langPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    color: '#38bdf8',
    border: '1px solid rgba(56,189,248,0.4)',
    borderRadius: 8,
    padding: '2px 6px',
    fontSize: 10,
    fontWeight: 800,
    cursor: 'pointer',
  },
  micAnchor: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  micRipple: { position: 'absolute', width: 52, height: 52, borderRadius: '50%', backgroundColor: '#dc2626', zIndex: 0 },
  fabMic: {
    width: 52,
    height: 52,
    borderRadius: '50%',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    boxShadow: '0 4px 14px rgba(30, 64, 175, 0.4)',
  },
  bottomNav: {
    flexShrink: 0,
    minHeight: 58,
    paddingBottom: 'env(safe-area-inset-bottom, 0px)',
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    zIndex: 20,
  },
  navItem: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' },
  navItemActive: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', color: '#1e40af' },
  navIconWrap: { width: 42, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  navIconActiveWrap: { width: 42, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#dbeafe', color: '#1e40af' },
  navLabel: { fontSize: 11, fontWeight: 700, marginTop: 2 },
};
