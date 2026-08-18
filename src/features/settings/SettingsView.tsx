import { useState, useEffect, useRef, ChangeEvent } from 'react';
import { motion } from 'motion/react';
import { 
  Settings, 
  Trash2, 
  RotateCcw, 
  Database, 
  Info, 
  Globe, 
  Sparkles, 
  ChevronRight,
  ShieldAlert,
  Volume2,
  Play,
  Pause,
  Download,
  Upload,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  FileCode,
  WifiOff,
  Smartphone,
  Monitor,
  Share2,
  Target,
  Plane,
  Briefcase,
  GraduationCap,
  Globe2,
  MessageCircle,
  Clock,
  Check,
  Bell,
  BellRing,
  Brain
} from 'lucide-react';
import { db } from '../../lib/db';
import { showToast } from '../../lib/utils';
import { useAppStore, type LearningGoal } from '../../store/useAppStore';
import { cacheAudioOnly } from '../../services/ttsService';
import { requestNotificationPermission, sendDueReviewNotification } from '../../services/notificationService';

export function SettingsView() {
  const { 
    streak, 
    setHasCompletedOnboarding, 
    setIsDataImported, 
    preferOffline, 
    setPreferOffline,
    learningGoal,
    setLearningGoal,
    dailyTarget,
    setDailyTarget,
    notificationsEnabled,
    setNotificationsEnabled,
    notificationTime,
    setNotificationTime
  } = useAppStore();
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // PWA (Progressive Web App) specific states
  const [isInstallable, setIsInstallable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  // WAV Database Manager State variables
  const [dbStats, setDbStats] = useState({
    totalWords: 0,
    cachedEn: 0,
    cachedSq: 0,
    cachedEnEx: 0,
    cachedSqEx: 0,
    totalMB: '0.00'
  });
  const [audioManagerOpen, setAudioManagerOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'sq' | 'both'>('both');
  const [selectedFields, setSelectedFields] = useState<'words' | 'examples' | 'both'>('words');
  const [delaySec, setDelaySec] = useState<number>(2);
  const [currentDownloadIndex, setCurrentDownloadIndex] = useState(0);
  const [totalToDownload, setTotalToDownload] = useState(0);
  const [currentWordLabel, setCurrentWordLabel] = useState('');
  const [cooldownTime, setCooldownTime] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  // Downloader synchronization refs to prevent state-drift in background loops
  const stateRef = useRef({
    isDownloading: false,
    isPaused: false,
    currentIndex: 0,
    targets: [] as any[]
  });

  const addLog = (text: string) => {
    const timestamp = new Date().toLocaleTimeString('sq-AL', { hour12: false });
    setLogs(prev => [`[${timestamp}] ${text}`, ...prev.slice(0, 49)]); // keep last 50 entries
  };

  const loadDbStats = async () => {
    try {
      const words = await db.words.toArray();
      let totalBytes = 0;
      let cachedEn = 0;
      let cachedSq = 0;
      let cachedEnEx = 0;
      let cachedSqEx = 0;
      
      words.forEach(w => {
        if (w.audio_en_blob) {
          totalBytes += w.audio_en_blob.size;
          cachedEn++;
        }
        if (w.audio_blob) {
          totalBytes += w.audio_blob.size;
          cachedSq++;
        }
        if (w.audio_example_blob) {
          totalBytes += w.audio_example_blob.size;
          cachedEnEx++;
        }
        if (w.audio_example_sq_blob) {
          totalBytes += w.audio_example_sq_blob.size;
          cachedSqEx++;
        }
      });
      
      const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
      setDbStats({
        totalWords: words.length,
        cachedEn,
        cachedSq,
        cachedEnEx,
        cachedSqEx,
        totalMB
      });
    } catch (e) {
      console.error("Error reading IndexedDB files for WAV summary:", e);
    }
  };

  useEffect(() => {
    loadDbStats();

    // Check if running in standalone display-mode
    const checkStandalone = () => {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                          (navigator as any).standalone === true;
      setIsInstalled(isStandalone);
    };

    checkStandalone();

    // Check if prompt is already stashed globally
    if ((window as any).deferredInstallPrompt) {
      setIsInstallable(true);
      setInstallPrompt((window as any).deferredInstallPrompt);
    }

    const handlePwaInstallable = () => {
      setIsInstallable(true);
      setInstallPrompt((window as any).deferredInstallPrompt);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setInstallPrompt(null);
      (window as any).deferredInstallPrompt = null;
      setMessage("Aplikacioni u instaluar me sukses në pajisjen tuaj! 📱");
      setTimeout(() => setMessage(null), 4000);
    };

    window.addEventListener('pwa-installable', handlePwaInstallable);
    window.addEventListener('appinstalled', handleAppInstalled);
    
    // Shut down download queue safely should the user navigate away from setting tab
    return () => {
      stateRef.current.isDownloading = false;
      window.removeEventListener('pwa-installable', handlePwaInstallable);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = installPrompt || (window as any).deferredInstallPrompt;
    if (!promptEvent) {
      showToast("Gabim: Shfletuesi juaj nuk e ka gati komandën e instalimit akoma.", "error", "PWA Instalimi");
      return;
    }

    // Show the install prompt
    promptEvent.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await promptEvent.userChoice;
    console.log(`[PWA] User response to installation: ${outcome}`);

    // We used the prompt, clear it
    (window as any).deferredInstallPrompt = null;
    setInstallPrompt(null);
    setIsInstallable(false);
  };

  const handleClearCachedAudios = async () => {
    if (!confirm("A jeni të sigurt që dëshironi të fshini të gjitha skedarët audio .wav të ruajtura lokalisht? Kjo do të lirojë hapësirën e pajisjes suaj, por do të kërkojë shkarkimin e tyre përsëri kur fjalët të luhen.")) return;
    
    setResetting(true);
    try {
      await db.words.toCollection().modify({
        audio_blob: undefined,
        audio_example_blob: undefined,
        audio_en_blob: undefined,
        audio_example_sq_blob: undefined
      });
      addLog("🧹 U fshinë të gjitha skedarët audio nga baza lokale.");
      setMessage("Baza e dëgjimeve lokale u fshi me sukses!");
      setTimeout(() => setMessage(null), 3500);
      loadDbStats();
    } catch (e) {
      console.error(e);
      showToast("Gabim gjatë largimit të audiove.", "error", "Fshirja Audio");
    } finally {
      setResetting(false);
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => {
        resolve(reader.result as string);
      };
      reader.onerror = reject;
    });
  };

  const base64ToBlob = (base64Str: string): Blob => {
    const arr = base64Str.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'audio/wav';
    const bstr = atob(arr[1] || arr[0]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  const runDownloadQueue = async () => {
    const { targets, currentIndex } = stateRef.current;
    
    if (currentIndex >= targets.length) {
      addLog(`🎉 Procesi i sinkronizimit përfundoi! U ndërtua i gjithë zëri lokal.`);
      setIsDownloading(false);
      stateRef.current.isDownloading = false;
      loadDbStats();
      return;
    }

    if (!stateRef.current.isDownloading) {
      return;
    }

    if (stateRef.current.isPaused) {
      addLog(`⏸️ Shkarkimi u pezullua përkohësisht. Shtypni "Vazhdo" për të vijuar.`);
      return;
    }

    const currentTarget = targets[currentIndex];
    setCurrentDownloadIndex(currentIndex);
    setCurrentWordLabel(`${currentTarget.label} (${currentTarget.lang === 'en' ? 'EN' : 'SQ'})`);

    try {
      addLog(`🔄 Sinkronizimi i fjalës [${currentIndex + 1}/${targets.length}]: "${currentTarget.label}" (${currentTarget.lang.toUpperCase()})...`);
      
      const success = await cacheAudioOnly(
        currentTarget.text,
        currentTarget.lang,
        currentTarget.wordId,
        currentTarget.type
      );

      if (success) {
        addLog(`✅ Ruajtur lokalisht: "${currentTarget.label}"`);
      }

      // Automatically advance index references
      stateRef.current.currentIndex = currentIndex + 1;
      setCurrentDownloadIndex(currentIndex + 1);

      // Periodically update statistics feedback
      if (currentIndex % 3 === 0) {
        loadDbStats();
      }

      // Spaced speed to prevent spamming
      const delay = Math.max(500, delaySec * 1000);
      setTimeout(() => {
        if (stateRef.current.isDownloading && !stateRef.current.isPaused) {
          runDownloadQueue();
        }
      }, delay);

    } catch (err: any) {
      const errMsg = err?.message || String(err);
      console.warn("Audio pack builder iteration failed:", err);

      if (errMsg.includes('GEMINI_API_KEY_MISSING') || errMsg.includes('GEMINI_API_DISABLED')) {
        addLog(`🔌 Shkarkimi i zhurmave nga Gemini API është çaktivizuar. Sistemi do të dëgjojë automatikisht duke përdorur zërin lokal të shfletuesit tuaj ose paketën e ngarkuar audio.`);
        setIsDownloading(false);
        stateRef.current.isDownloading = false;
        return;
      }

      const isQuota = errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('quota') || errMsg.includes('limit');
      
      if (isQuota) {
        addLog(`🚨 Gemini Limit (Kodi 429). Aktivizua mbrojtja automatike! Riprovimi pas 15 sekondave...`);
        let cd = 15;
        setCooldownTime(cd);
        
        const interval = setInterval(() => {
          cd--;
          setCooldownTime(cd);
          if (cd <= 0) {
            clearInterval(interval);
            setCooldownTime(0);
            addLog(`🔄 Kohëmatësi mbaroi. Ri-fillon procesi për fjalën "${currentTarget.label}"...`);
            if (stateRef.current.isDownloading && !stateRef.current.isPaused) {
              runDownloadQueue();
            }
          }
        }, 1000);
      } else {
        addLog(`⚠️ Gabim i thjeshtë [${currentTarget.label}]: ${errMsg}. Kalojmë te fjala tjetër...`);
        
        stateRef.current.currentIndex = currentIndex + 1;
        setCurrentDownloadIndex(currentIndex + 1);
        
        const delay = Math.max(500, delaySec * 1000);
        setTimeout(() => {
          if (stateRef.current.isDownloading && !stateRef.current.isPaused) {
            runDownloadQueue();
          }
        }, delay);
      }
    }
  };

  const startGenerating = async () => {
    try {
      addLog(`👉 Duke filluar analizimin e databazës së Shqip Mira...`);
      const words = await db.words.toArray();
      const targetsList: any[] = [];

      words.forEach(word => {
        const needsEnWord = (selectedLanguage === 'en' || selectedLanguage === 'both') && 
                            (selectedFields === 'words' || selectedFields === 'both') && 
                            !word.audio_en_blob;
                            
        const needsSqWord = (selectedLanguage === 'sq' || selectedLanguage === 'both') && 
                            (selectedFields === 'words' || selectedFields === 'both') && 
                            !word.audio_blob;

        const needsEnEx = (selectedLanguage === 'en' || selectedLanguage === 'both') && 
                          (selectedFields === 'examples' || selectedFields === 'both') && 
                          !word.audio_example_blob && 
                          word.example_en;

        const needsSqEx = (selectedLanguage === 'sq' || selectedLanguage === 'both') && 
                          (selectedFields === 'examples' || selectedFields === 'both') && 
                          !word.audio_example_sq_blob && 
                          word.example_sq;

        if (needsEnWord) {
          targetsList.push({
            wordId: word.id,
            text: word.english,
            lang: 'en',
            type: 'word',
            label: word.english
          });
        }
        if (needsSqWord) {
          targetsList.push({
            wordId: word.id,
            text: word.albanian,
            lang: 'sq',
            type: 'word',
            label: word.albanian
          });
        }
        if (needsEnEx) {
          targetsList.push({
            wordId: word.id,
            text: word.example_en,
            lang: 'en',
            type: 'example',
            label: `Ex: ${word.english}`
          });
        }
        if (needsSqEx) {
          targetsList.push({
            wordId: word.id,
            text: word.example_sq,
            lang: 'sq',
            type: 'example',
            label: `Ex: ${word.albanian}`
          });
        }
      });

      if (targetsList.length === 0) {
        addLog(`✨ Baza e të dhënave është plotësisht e kompletuar për kriteret e zgjedhura! Nuk nevojitet asnjë shkarkim.`);
        showToast("Baza e të dhënave audio .wav është tashmë 100% e kompletuar!", "success", "Sinkronizimi");
        return;
      }

      addLog(`🚀 Gjetëm ${targetsList.length} skedarë zanorë për t'u rindërtuar.`);
      
      stateRef.current = {
        isDownloading: true,
        isPaused: false,
        currentIndex: 0,
        targets: targetsList
      };

      setIsDownloading(true);
      setIsPaused(false);
      setCurrentDownloadIndex(0);
      setTotalToDownload(targetsList.length);

      // Start the queue worker
      runDownloadQueue();

    } catch (e: any) {
      addLog(`❌ Ndodhi një gabim: ${e.message || String(e)}`);
    }
  };

  const handlePause = () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    stateRef.current.isPaused = nextPaused;
    if (!nextPaused) {
      addLog(`▶️ Mbyllur pauza. Duke vazhduar ndërtimin zanor...`);
      runDownloadQueue();
    } else {
      addLog(`⏸️ Ndaluar faza e shkarkimit.`);
    }
  };

  const handleCancel = () => {
    setIsDownloading(false);
    setIsPaused(false);
    stateRef.current.isDownloading = false;
    stateRef.current.isPaused = false;
    addLog(`⏹️ Procesi i ndërtimit zanor u ndërpre plotësisht nga përdoruesi.`);
  };

  const handleExportAudioDb = async () => {
    try {
      addLog(`📦 Duke mbledhur dhe kompresuar të gjitha .wav filet nga pajisja...`);
      const words = await db.words.toArray();
      const exportObject: Record<string, {
        audio_en_b64?: string;
        audio_sq_b64?: string;
        audio_ex_en_b64?: string;
        audio_ex_sq_b64?: string;
      }> = {};

      let totalExported = 0;

      for (const word of words) {
        const entry: any = {};
        if (word.audio_en_blob) {
          entry.audio_en_b64 = await blobToBase64(word.audio_en_blob);
        }
        if (word.audio_blob) {
          entry.audio_sq_b64 = await blobToBase64(word.audio_blob);
        }
        if (word.audio_example_blob) {
          entry.audio_ex_en_b64 = await blobToBase64(word.audio_example_blob);
        }
        if (word.audio_example_sq_blob) {
          entry.audio_ex_sq_b64 = await blobToBase64(word.audio_example_sq_blob);
        }

        if (Object.keys(entry).length > 0) {
          exportObject[word.id] = entry;
          totalExported++;
        }
      }

      if (totalExported === 0) {
        showToast("Baza e të dhënave tuaj zanor është bosh. Shkarkoni ose dëgjoni disa fjalë përpara eksportimit.", "info", "Eksportimi");
        addLog(`⚠️ Anuluar: Nuk ka të dhëna audio .wav për të eksportuar.`);
        return;
      }

      addLog(`💾 Duke paketuar skedarin e plotë audio për ${totalExported} fjalë...`);
      
      const jsonString = JSON.stringify({
        appName: 'Shqip Mira',
        version: '1.2.0',
        exportedAt: new Date().toISOString(),
        audioData: exportObject
      });

      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `shqiplingua-audio-db-pack-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      addLog(`✨ Paketa audio (.json backup) u shkarkua me sukses ditor! (${totalExported} fjalë)`);
    } catch (err: any) {
      console.error("Audio backup export error:", err);
      addLog(`❌ Gabim gjatë eksportimit: ${err.message || String(err)}`);
    }
  };

  const handleImportAudioDb = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        addLog(`📂 Duke lexuar skedarin tuaj të ngarkuar...`);
        const data = JSON.parse(e.target?.result as string);
        
        if (data.appName !== 'ShqipLingua' && data.appName !== 'Shqip Mira' || !data.audioData) {
          showToast("Gabim: Skedari i ngarkuar nuk është një paketë e vlefshme zëri e Shqip Mira.", "error", "Importimi");
          addLog(`❌ Format i pavlefshëm audio.`);
          return;
        }

        const audioMap = data.audioData;
        const keys = Object.keys(audioMap);
        addLog(`🧠 Gjetëm të dhëna zëri për ${keys.length} fjalë. Duke i shpërndarë lokalisht...`);

        let importedCount = 0;
        for (const wordId of keys) {
          const entry = audioMap[wordId];
          const updateObj: any = {};
          
          if (entry.audio_en_b64) {
            updateObj.audio_en_blob = base64ToBlob(entry.audio_en_b64);
          }
          if (entry.audio_sq_b64) {
            updateObj.audio_blob = base64ToBlob(entry.audio_sq_b64);
          }
          if (entry.audio_ex_en_b64) {
            updateObj.audio_example_blob = base64ToBlob(entry.audio_ex_en_b64);
          }
          if (entry.audio_ex_sq_b64) {
            updateObj.audio_example_sq_blob = base64ToBlob(entry.audio_ex_sq_b64);
          }

          if (Object.keys(updateObj).length > 0) {
            await db.words.update(wordId, updateObj);
            importedCount++;
          }
        }

        addLog(`🎉 Përfunduar! U importuan plotësisht me sukses .wav filet për ${importedCount} fjalë.`);
        showToast(`Baza lokale u ngarkua me sukses! U instaluan ${importedCount} fjalë offline.`, "success", "Importimi");
        loadDbStats();
      } catch (err: any) {
        console.error("Import audio failure:", err);
        addLog(`❌ Gabim leximi: ${err.message}`);
        showToast("Ndodhi një gabim gjatë importimit të skedarit.", "error", "Importimi");
      }
    };
    reader.readAsText(file);
  };

  const handleResetPractice = async () => {
    if (!confirm("A jeni të sigurt që dëshironi të fshini të gjithë historikun tuaj të studimit dhe të rinisni intervalet e kujtesës me 0? Kjo do të ruajë fjalët tuaja të preferuara.")) return;
    
    setResetting(true);
    try {
      // Clear practice history
      await db.history.clear();
      
      // Reset all word attributes
      await db.words.toCollection().modify({
        learned_status: 0,
        last_practiced: undefined,
        next_review: Date.now()
      });

      setMessage("Përparimi i studimit u rivendos me sukses!");
      setTimeout(() => setMessage(null), 3500);
    } catch (e) {
      console.error(e);
      showToast("Ndodhi një gabim gjatë rivendosjes.", "error", "Rivendosja");
    } finally {
      setResetting(false);
    }
  };

  const handleTotalReset = async () => {
    if (!confirm("Kujdes! Kjo do të fshijë plotësisht bazën e të dhënave, duke përfshirë fjalët e preferuara, historikun, dhe do t'ju kthejë në faqen kryesore të instalimit (Onboarding). A dëshironi të vazhdoni?")) return;
    
    setResetting(true);
    try {
      await db.delete();
      
      // Update store state
      localStorage.clear();
      setHasCompletedOnboarding(false);
      setIsDataImported(false, "");
      
      // Force reload to re-run everything freshly
      window.location.reload();
    } catch (e) {
      console.error(e);
      showToast("Ndodhi një gabim gjatë fshirjes së plotë.", "error", "Fshirja");
      setResetting(false);
    }
  };

  return (
    <div className="min-h-full bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-white px-6 py-5 border-b border-gray-100 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Cilësimet</h1>
            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Konfigurimi i aplikacionit</p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6 max-w-md mx-auto">
        
        {/* Status Alerts Notification */}
        {message && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-2xl border border-emerald-100 shadow-sm"
          >
            {message}
          </motion.div>
        )}

        {/* PERSONALIZED LEARNING PATH & GOALS */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
              <Target className="w-5 h-5" />
            </div>
            <div className="text-left">
              <h3 className="font-bold text-gray-900 text-sm">Plani & Qëllimi Mësimor</h3>
              <p className="text-[10px] text-gray-400">Përshtatni objektivin tuaj dhe synimin ditor</p>
            </div>
          </div>

          {/* Goal Selector */}
          <div className="space-y-2 pt-1 text-left">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Qëllimi Kryesor</span>
            <div className="grid grid-cols-1 gap-2">
              {[
                { id: 'travel' as LearningGoal, label: 'Udhëtime & Pushime', icon: Plane, desc: 'Aeroporte, hotele & komunikim turistik' },
                { id: 'work' as LearningGoal, label: 'Punë & Karrierë', icon: Briefcase, desc: 'Email-e zyrtare & terminologji profesionale' },
                { id: 'conversation' as LearningGoal, label: 'Biseda të Përditshme', icon: MessageCircle, desc: 'Shprehje praktike & rrjedhshmëri' },
                { id: 'living' as LearningGoal, label: 'Jetesë Jashtë Shtetit', icon: Globe2, desc: 'Integrim shoqëror & shërbime' },
                { id: 'exam' as LearningGoal, label: 'Shkollë & Provime', icon: GraduationCap, desc: 'Gramatikë & teste ndërkombëtare' }
              ].map((g) => {
                const isSelected = (learningGoal || 'conversation') === g.id;
                const Icon = g.icon;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setLearningGoal(g.id);
                      showToast(`Qëllimi u ndryshua: ${g.label}`, 'success', 'Personalizimi');
                    }}
                    className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected 
                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm ring-2 ring-indigo-600/20' 
                        : 'border-gray-200 hover:border-gray-300 bg-gray-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${isSelected ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-xs">{g.label}</h4>
                        <p className="text-[10px] text-gray-500">{g.desc}</p>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Selector */}
          <div className="space-y-2 pt-2 border-t border-gray-50 text-left">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Synimi Ditor i Kohës / Fjalëve</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { min: 5, words: 5, label: '5 min' },
                { min: 10, words: 10, label: '10 min' },
                { min: 15, words: 15, label: '15 min' }
              ].map((t) => {
                const isSelected = (dailyTarget || 10) === t.min;
                return (
                  <button
                    key={t.min}
                    type="button"
                    onClick={() => {
                      setDailyTarget(t.min);
                      showToast(`Synimi ditor: ${t.min} min (${t.words} fjalë)`, 'success', 'Synimi Ditor');
                    }}
                    className={`py-2.5 px-2 rounded-2xl border text-center font-extrabold text-xs transition-all cursor-pointer ${
                      isSelected 
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' 
                        : 'border-gray-200 text-gray-700 bg-gray-50/50 hover:bg-gray-100'
                    }`}
                  >
                    <div>{t.label} / ditë</div>
                    <div className={`text-[10px] font-normal ${isSelected ? 'text-indigo-100' : 'text-gray-400'}`}>
                      {t.words} fjalë
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* NOTIFICATIONS & SPNotification / SRS RE-ENGAGEMENT SETTINGS */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4 text-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${notificationsEnabled ? 'bg-indigo-50 text-indigo-600' : 'bg-gray-100 text-gray-400'}`}>
                {notificationsEnabled ? <BellRing className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-sm">Kujtesa Ditore & Spaced Repetition</h3>
                <p className="text-[10px] text-gray-400">Njoftime inteligjente për parandalimin e harresës</p>
              </div>
            </div>

            {/* Toggle switch */}
            <button
              type="button"
              onClick={async () => {
                if (!notificationsEnabled) {
                  const granted = await requestNotificationPermission();
                  if (granted) {
                    showToast("Njoftimet ditore u aktivizuan me sukses!", "success", "Njoftimet");
                  } else {
                    showToast("Leja për njoftime u refuzua nga shfletuesi.", "info", "Njoftimet");
                  }
                } else {
                  setNotificationsEnabled(false);
                  showToast("Njoftimet ditore u çaktivizuan.", "info", "Njoftimet");
                }
              }}
              className={`w-12 h-6.5 rounded-full p-1 transition-colors cursor-pointer relative ${
                notificationsEnabled ? 'bg-indigo-600' : 'bg-gray-200'
              }`}
            >
              <div className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                notificationsEnabled ? 'translate-x-5.5' : 'translate-x-0'
              }`} />
            </button>
          </div>

          <p className="text-xs text-gray-500 leading-relaxed font-medium">
            Sistemi llogarit saktësisht kohën kur një fjalë po rrezikon të harrohet (Spaced Repetition) dhe ju dërgon një kujtesë miqësore në orarin e zgjedhur për të bërë një seancë të shpejtë 3-minutëshe.
          </p>

          {/* Time Picker and Test Notification */}
          <div className="space-y-3 pt-2 border-t border-gray-50">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                Ora e preferuar e studimit
              </span>
              <input 
                type="time"
                value={notificationTime || '20:00'}
                onChange={(e) => {
                  setNotificationTime(e.target.value);
                  showToast(`Ora e njoftimit u vendos në ${e.target.value}`, 'success', 'Orari i Studimit');
                }}
                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={async () => {
                  await sendDueReviewNotification(true);
                }}
                className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-extrabold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer select-none active:scale-95"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Dërgo Njoftim Testues Tani</span>
              </button>

              <span className="text-[10px] text-gray-400 font-medium">
                {notificationsEnabled ? '✓ Aktiv' : 'Jo aktiv'}
              </span>
            </div>
          </div>
        </div>

        {/* SYSTEM REFRESH BOX */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">Menaxhimi i të Dhënave</h3>
              <p className="text-[10px] text-gray-400">Pastro me lehtësi të dhënat dhe historikun lokal</p>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {/* Reset Practice Progress */}
            <button
              onClick={handleResetPractice}
              disabled={resetting}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 hover:bg-gray-100/50 transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3 text-left">
                <RotateCcw className="w-4 h-4 text-indigo-500" />
                <div>
                  <p className="text-xs font-bold text-gray-800">Rivendos Përparimin</p>
                  <p className="text-[9px] text-gray-400 mt-0.5 leading-normal">Kjo do të pastrojë statistikat, XP dhe do rivendosë SRS intervalet.</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300" />
            </button>

            {/* Total Reset (Wipe Out) */}
            <button
              onClick={handleTotalReset}
              disabled={resetting}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-rose-50/50 border border-rose-50 hover:bg-rose-50/80 transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3 text-left">
                <Trash2 className="w-4 h-4 text-rose-500" />
                <div>
                  <p className="text-xs font-bold text-rose-700">Fshi Gjithçka (Reset Klinik)</p>
                  <p className="text-[9px] text-rose-400 mt-0.5 leading-normal">Fshin bookmark-et, fjalët dhe do t'ju kthejë në onboarding fillestar.</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-300" />
            </button>
          </div>
        </div>

        {/* PWA INSTALLATION SECURITY BOX */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
              <Smartphone className="w-5 h-5 shrink-0" />
            </div>
            <div className="text-left">
              <h3 className="font-bold text-gray-900 text-sm">Instalo Aplikacionin</h3>
              <p className="text-[10px] text-gray-400">Përdor Shqip Mira si aplikacion pajisjeje (PWA)</p>
            </div>
          </div>

          <div className="pt-2 border-t border-gray-50 space-y-3">
            {isInstalled ? (
              /* Success Installed state badge */
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 space-y-2 text-left">
                <div className="flex items-center gap-2 text-emerald-850">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <span className="font-black text-xs">Pajisja juaj është e konfiguruar!</span>
                </div>
                <p className="text-[10px] text-emerald-700/90 leading-relaxed font-semibold">
                  Mënyra PWA është aktive. Shqip Mira është i instaluar në pajisjen tuaj dhe po funksionon si aplikacion fillestar, duke ofruar shpejtësi maksimale dhe siguri offline.
                </p>
              </div>
            ) : isInstallable ? (
              /* Ready to install block */
              <div className="space-y-3 text-left">
                <p className="text-[10.5px] text-gray-650 leading-relaxed">
                  Versioni juaj i shfletuesit e mbështet instalimin e plotë! Klikoni butonin më poshtë për ta shtuar Shqip Mira në ekranin tuaj fillestar (Home Screen) të celularit ose kompjuterit.
                </p>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl flex items-center justify-center gap-2 font-extrabold text-xs shadow-md shadow-indigo-100 transition-all cursor-pointer select-none active:scale-[0.98]"
                >
                  <Smartphone className="w-4 h-4" />
                  Instalo Shqip Mira 📥
                </button>
              </div>
            ) : (
              /* Manual configuration info (for iOS / other sandboxed environments) */
              <div className="space-y-4 text-left">
                <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-100 flex gap-2.5 items-start">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-amber-900 leading-none">Udhëzuesi i Instalimit të Shpejtë</p>
                    <p className="text-[10px] text-amber-800/80 leading-relaxed">
                      Për të krijuar përvojën e plotë si aplikacion (alternative e vërtetë e .APK) në telefonin tuaj, ndiqni hapat e thjeshtë më poshtë:
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 pl-1.5">
                  {/* iOS step */}
                  <div className="flex gap-3 items-start text-xs">
                    <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-600 shrink-0 mt-0.5">
                      iOS
                    </div>
                    <div className="text-gray-650 leading-relaxed text-[11px]">
                      Hapni shfletuesin <span className="font-extrabold text-gray-900">Safari</span>. Shtypni butonin e shpërndarjes <span className="font-semibold text-indigo-600 inline-flex items-center gap-1"><Share2 className="w-3 h-3 inline" /> (Share)</span> dhe zgjidhni <span className="font-extrabold text-gray-900 bg-gray-150/60 px-1.5 py-0.5 rounded text-[10px]">Add to Home Screen</span> (Shto në ekranin kryesor).
                    </div>
                  </div>

                  {/* Android / Desktop step */}
                  <div className="flex gap-3 items-start text-xs">
                    <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-600 shrink-0 mt-0.5">
                      AND
                    </div>
                    <div className="text-gray-650 leading-relaxed text-[11px]">
                      Shtypni cilësimet me 3 pika <span className="font-extrabold text-gray-900">⋮</span> ose ikonën e shkarkimit në <span className="font-bold text-gray-900">Google Chrome</span> dhe zgjidhni <span className="font-extrabold text-gray-900 bg-gray-150/60 px-1.5 py-0.5 rounded text-[10px]">Add to Home Screen</span> ose <span className="font-bold text-gray-900">Shto Aplikacionin</span>.
                    </div>
                  </div>
                </div>

                <p className="text-[9px] text-gray-400 leading-normal pl-2 border-l-2 border-indigo-200">
                  Pas instalimit, Shqip Mira do të funksionojë pavarësisht shfletuesit, duke zënë më pak hapësirë dhe duke u nisur direkt nga ekrani juaj.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* OFFLINE MODE CONTROL CARD */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                <WifiOff className="w-5 h-5" />
              </div>
              <div className="text-left">
                <h3 className="font-bold text-gray-900 text-sm">Mënyra 100% Offline</h3>
                <p className="text-[10px] text-emerald-600 font-extrabold uppercase tracking-wide">E aktivizuar përherë</p>
              </div>
            </div>
            <div className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-1 rounded-xl">
              AKTIVE 🔌
            </div>
          </div>

          <div className="pt-2 border-t border-gray-50 text-xs text-gray-600 space-y-2 leading-relaxed text-left">
            <p>
              Statusi: <span className="font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                LOCALLY POWERED (Pa Gemini API)
              </span>
            </p>
            <p className="text-[10px] text-gray-450 leading-normal">
              Aplikacioni funksionon plotësisht jashtë-linje dhe nuk bën thirrje të jashtme në Gemini API. Skedarët audio luhen direkt nga kujtesa lokale (.wav) ose përmes motorit zanor të shfletuesit tuaj (Web Speech API). Nuk ka kosto apo kufizime kuote!
            </p>
          </div>
        </div>

        {/* WAV AUDIO DATABASE CARD */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div 
            onClick={() => {
              setAudioManagerOpen(!audioManagerOpen);
              loadDbStats();
            }}
            className="flex items-center justify-between cursor-pointer select-none"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                <Volume2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-sm">Databaza e Zërit (.wav)</h3>
                <p className="text-[10px] text-gray-400">Menaxho dëgjimin offline dhe sinkronizimin</p>
              </div>
            </div>
            {audioManagerOpen ? (
              <ChevronUp className="w-5 h-5 text-gray-400 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400 shrink-0" />
            )}
          </div>

          {/* Collapsible content */}
          {audioManagerOpen ? (
            <div className="space-y-4 pt-2 border-t border-gray-50 text-left">
              
              {/* Quick Cache Stats */}
              <div className="bg-gray-50/50 rounded-2xl p-4 border border-gray-100 space-y-3">
                <h4 className="text-xs font-black text-gray-500 uppercase tracking-wider">Hapësira & Statusi</h4>
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white p-2.5 rounded-xl border border-gray-100 text-center">
                    <p className="text-[9px] font-black uppercase text-gray-400">Zërat Anglisht</p>
                    <p className="text-base font-black text-indigo-600 mt-1">
                      {dbStats.cachedEn} <span className="text-xs font-semibold text-gray-400">/ {dbStats.totalWords}</span>
                    </p>
                    {dbStats.cachedEnEx > 0 && (
                      <p className="text-[8px] font-bold text-gray-400 flex items-center justify-center gap-0.5 mt-0.5">
                        +{dbStats.cachedEnEx} shembuj
                      </p>
                    )}
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-gray-100 text-center">
                    <p className="text-[9px] font-black uppercase text-gray-400">Zërat Shqip</p>
                    <p className="text-base font-black text-indigo-600 mt-1">
                      {dbStats.cachedSq} <span className="text-xs font-semibold text-gray-400">/ {dbStats.totalWords}</span>
                    </p>
                    {dbStats.cachedSqEx > 0 && (
                      <p className="text-[8px] font-bold text-gray-400 flex items-center justify-center gap-0.5 mt-0.5">
                        +{dbStats.cachedSqEx} shembuj
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs py-1.5 px-3 bg-white rounded-xl border border-gray-100">
                  <span className="font-bold text-gray-500 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-indigo-500" /> Disk Local (WAV)
                  </span>
                  <span className="font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md text-[10px]">
                    {dbStats.totalMB} MB
                  </span>
                </div>
              </div>

              {/* Loader Controls */}
              {!isDownloading ? (
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-gray-500 uppercase tracking-wider">Metoda e Sinkronizimit</h4>
                  
                  {/* Select Language */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase text-gray-450">Zgjidh Gjuhën</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['both', 'en', 'sq'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setSelectedLanguage(lang)}
                          className={`py-2 px-1 text-[11px] font-bold rounded-xl border transition-all cursor-pointer ${
                            selectedLanguage === lang
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-700 font-extrabold shadow-sm'
                              : 'bg-white border-gray-150 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {lang === 'both' ? 'Të dyja' : lang === 'en' ? 'Anglisht' : 'Shqip'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Select Target Fields */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase text-gray-455">Lloji i Audiove</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['words', 'examples', 'both'] as const).map((fields) => (
                        <button
                          key={fields}
                          type="button"
                          onClick={() => setSelectedFields(fields)}
                          className={`py-2 px-1 text-[11px] font-bold rounded-xl border transition-all cursor-pointer ${
                            selectedFields === fields
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-700 font-extrabold shadow-sm'
                              : 'bg-white border-gray-150 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {fields === 'words' ? 'Vetëm Fjalët' : fields === 'examples' ? 'Fjalitë' : 'Të dyja'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Interval slider */}
                  <div className="space-y-1.5 bg-gray-50 rounded-xl p-3 border border-gray-100">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-400">
                      <span>Vonesa midis kërkesave</span>
                      <span className="text-indigo-600 font-extrabold">{delaySec} sekonda</span>
                    </div>
                    <input 
                      type="range"
                      min="0.5"
                      max="5"
                      step="0.5"
                      value={delaySec}
                      onChange={(e) => setDelaySec(parseFloat(e.target.value))}
                      className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <p className="text-[8px] text-gray-400 leading-normal">
                      Shtimi i një vonese të shkurtër mbron çelësin tuaj Gemini nga tejkalimi i limiteve të kuotës (kodi 429).
                    </p>
                  </div>

                  {/* Action download button */}
                  <button
                    type="button"
                    onClick={startGenerating}
                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl flex items-center justify-center gap-2 font-extrabold text-xs shadow-md shadow-indigo-100 hover:shadow-lg transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Ndërto Databazën Audio (.wav)
                  </button>
                </div>
              ) : (
                /* DOWNLOADING STATE ACTIVE COMPONENT */
                <div className="bg-indigo-50/40 border border-indigo-100 p-4 rounded-2xl space-y-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-indigo-800 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-indigo-600 block animate-pulse"></span>
                      {isPaused ? 'Pezulluar' : 'Duke ndërtuar zërin...'}
                    </span>
                    <span className="font-black text-indigo-700">
                      {currentDownloadIndex} / {totalToDownload} ({Math.round((currentDownloadIndex / (totalToDownload || 1)) * 100)}%)
                    </span>
                  </div>

                  {/* ProgressBar */}
                  <div className="w-full h-3 bg-indigo-100/50 rounded-full overflow-hidden border border-indigo-200">
                    <div 
                      className="h-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${(currentDownloadIndex / (totalToDownload || 1)) * 100}%` }}
                    ></div>
                  </div>

                  {/* CurrentWord tracker */}
                  <div className="text-[11px] font-bold text-indigo-900 bg-white p-2.5 rounded-xl border border-indigo-100 flex items-center justify-between">
                    <span className="text-indigo-400 uppercase text-[9px] font-black">Fjala aktuale:</span>
                    <span className="font-black text-indigo-950 truncate max-w-[200px] ml-2 text-right">{currentWordLabel || 'Duke filluar...'}</span>
                  </div>

                  {/* Cooldown system warning notice */}
                  {cooldownTime > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-[10px] font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Mbrojtja inteligjente: Duke pritur {cooldownTime}s para vazhdimit automatik...</span>
                    </div>
                  )}

                  {/* Downloader commands */}
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={handlePause}
                      className="flex-1 py-3 bg-white hover:bg-slate-50 border border-indigo-200 text-indigo-800 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isPaused ? <Play className="w-4 h-4 text-emerald-500" /> : <Pause className="w-4 h-4 text-amber-500" />}
                      {isPaused ? 'Vazhdo' : 'Pauzë'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="flex-1 py-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Ndërpre
                    </button>
                  </div>
                </div>
              )}

              {/* Import/Export Backup Buttons */}
              <div className="border-t border-gray-50 pt-3 flex flex-col gap-2">
                <p className="text-[10px] font-black uppercase text-gray-400">Rezerva & Shpërndaje Paketën</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  
                  {/* Export */}
                  <button
                    type="button"
                    onClick={handleExportAudioDb}
                    disabled={isDownloading}
                    className="py-3 bg-gray-50 hover:bg-indigo-50/40 border border-gray-150 hover:border-indigo-200 text-gray-700 hover:text-indigo-700 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4 text-indigo-500" />
                    Eksporto Paketë
                  </button>

                  {/* Import Wrapper */}
                  <label className="py-3 bg-gray-50 hover:bg-indigo-50/40 border border-gray-150 hover:border-indigo-200 text-gray-700 hover:text-indigo-700 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors text-center">
                    <Upload className="w-4 h-4 text-indigo-500" />
                    <span>Importo Paketë</span>
                    <input 
                      type="file" 
                      accept=".json" 
                      onChange={handleImportAudioDb} 
                      className="hidden" 
                      disabled={isDownloading}
                    />
                  </label>
                </div>
                <p className="text-[8px] text-gray-400 leading-normal">
                  Eksportoni databazën audio .wav të pajisjes tuaj si skedar JSON për ta ruajtur si backup, ose dërgojeni tek pajisjet e tjera për të shmangur kërkesat e limituara të Gemini API.
                </p>
              </div>

              {/* Live Status logs Terminal style */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center animate-fade-in">
                  <span className="text-[10px] font-black uppercase text-gray-400 flex items-center gap-1">
                    <FileCode className="w-3.5 h-3.5 text-indigo-400" /> Log-et e Sinkronizimit
                  </span>
                  <button 
                    type="button"
                    onClick={() => setLogs([])}
                    className="text-[9px] font-bold text-indigo-500 hover:underline cursor-pointer"
                  >
                    Pastro
                  </button>
                </div>
                <div className="bg-indigo-950 text-[10px] font-mono text-indigo-100 p-3 rounded-xl h-24 overflow-y-auto select-all leading-normal scrolling-touch flex flex-col justify-end shadow-inner-lg">
                  {logs.length === 0 ? (
                    <span className="text-indigo-300/40 block italic text-center py-2">Asnjë log i gjeneruar aktualisht. Aktivizoni ndërtuesin zanor.</span>
                  ) : (
                    <div className="flex flex-col-reverse justify-start overflow-y-auto max-h-full">
                      {logs.map((log, i) => (
                        <div key={i} className="py-0.5 truncate border-b border-indigo-900/30 text-indigo-200">{log}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Clear button in settings panel */}
              {dbStats.totalMB !== '0.00' && (
                <button
                  type="button"
                  onClick={handleClearCachedAudios}
                  disabled={isDownloading}
                  className="w-full py-2.5 bg-rose-50/80 hover:bg-rose-100/70 text-rose-700 rounded-xl flex items-center justify-center gap-1.5 font-bold text-[11px] border border-rose-100 transition-colors cursor-pointer mt-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Ktheji të gjitha audiot lokale në "Online" (Spastro)
                </button>
              )}
              
            </div>
          ) : (
            /* Brief Row stats summary when closed */
            <div 
              onClick={() => {
                setAudioManagerOpen(true);
                loadDbStats();
              }}
              className="flex items-center justify-between text-[11px] bg-indigo-50/20 hover:bg-indigo-50/45 py-2.5 px-4 rounded-2xl border border-indigo-100/30 text-indigo-900 font-bold cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-1 shrink-0">
                <Database className="w-3.5 h-3.5 text-indigo-500" /> Disk lokal: <span className="font-black text-indigo-700">{dbStats.totalMB} MB</span>
              </span>
              <span className="text-gray-400 font-bold">•</span>
              <span className="truncate">
                {dbStats.cachedEn + dbStats.cachedSq} skedarë zanorë (.wav)
              </span>
            </div>
          )}
        </div>

        {/* INFO ABOUT SHQIPLINGUA */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">Rreth Shqip Mira</h3>
              <p className="text-[10px] text-gray-400">Detajet dhe karakteristikat e aplikacionit</p>
            </div>
          </div>

          <div className="space-y-3 pt-2 text-xs text-gray-600 leading-relaxed font-sans">
            <div className="flex justify-between items-center py-2 border-b border-gray-50">
              <span className="font-bold text-gray-400 uppercase tracking-wider text-[9px]">Gjuha e Shërbimit</span>
              <span className="font-semibold text-gray-800">Shqip 🇦🇱 ➔ Anglisht 🇬🇧</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-50">
              <span className="font-bold text-gray-400 uppercase tracking-wider text-[9px]">Ofruesi i Zërit</span>
              <span className="font-semibold text-gray-800">
                Browser Speech & Local Cache (Offline 🔌)
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-50">
              <span className="font-bold text-gray-400 uppercase tracking-wider text-[9px]">Arkitektura e Depozitimit</span>
              <span className="font-semibold text-gray-800">Local IndexedDB Cache (Dexie.js)</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="font-bold text-gray-400 uppercase tracking-wider text-[9px]">Algoritmi SRS</span>
              <span className="font-semibold text-gray-800">Leitner Memory Interval System</span>
            </div>
          </div>
        </div>

        {/* METADATA SHIELD */}
        <div className="flex items-center justify-center gap-2 text-gray-350 text-[10px] font-bold uppercase tracking-wider text-center py-4">
          <Globe className="w-3.5 h-3.5 text-gray-400" />
          <span>Shqip Mira v1.1.0 • Mësimi Integrues 2026</span>
        </div>

      </div>
    </div>
  );
}
