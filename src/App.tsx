import { useState, useEffect } from 'react';
import { useAppStore } from './store/useAppStore';
import { Onboarding } from './features/onboarding/Onboarding';
import { MainLayout } from './components/MainLayout';
import { HomeDashboard } from './features/home/HomeDashboard';
import { WordList } from './features/categories/WordList';
import { PracticeDashboard } from './features/practice/PracticeDashboard';
import { FavoritesView } from './features/favorites/FavoritesView';
import { StatsView } from './features/stats/StatsView';
import { SettingsView } from './features/settings/SettingsView';
import { motion, AnimatePresence } from 'motion/react';
import { type Category } from './lib/db';
import { sampleDictionary } from './assets/data/sample_dictionary';
import { VolumeX, X, CheckCircle2, AlertCircle, Info, Bell } from 'lucide-react';
import { showToast } from './lib/utils';
import { initNotificationDaemon } from './services/notificationService';

export default function App() {
  const { hasCompletedOnboarding, updateStreak, isDataImported, currentDataVersion } = useAppStore();
  const [activeTab, setActiveTab] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [toast, setToast] = useState<{ type: 'quota' | 'error' | 'success' | 'info'; message: string; title?: string; visible: boolean } | null>(null);

  const needsUpdate = currentDataVersion !== sampleDictionary.app_info.version;

  useEffect(() => {
    if (hasCompletedOnboarding && !needsUpdate) {
      updateStreak();
      initNotificationDaemon();
    }
  }, [hasCompletedOnboarding, updateStreak, needsUpdate]);

  useEffect(() => {
    const handleFallback = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { reason } = customEvent.detail || {};
      const message = reason === 'quota_exceeded'
        ? 'Zëri i Gemini ka arritur kufirin ditor (quota/429). Aktivizua automatikisht zëri zëvendësues offline i pajisjes suaj!'
        : 'Zëri i Gemini nuk është i disponueshëm për momentin. Po përdoret zëri zëvendësues i pajisjes suaj.';

      showToast(message, reason === 'quota_exceeded' ? 'quota' : 'error', 'Sistemi i Zërit');
    };

    const handleAppToast = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { message, type, title } = customEvent.detail || {};
      setToast({
        type: type || 'info',
        message: message || '',
        title: title || '',
        visible: true
      });
    };

    window.addEventListener('tts-fallback-triggered', handleFallback);
    window.addEventListener('app-toast', handleAppToast);
    return () => {
      window.removeEventListener('tts-fallback-triggered', handleFallback);
      window.removeEventListener('app-toast', handleAppToast);
    };
  }, []);

  useEffect(() => {
    if (toast && toast.visible) {
      const timer = setTimeout(() => {
        setToast(prev => prev ? { ...prev, visible: false } : null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  if (!hasCompletedOnboarding || !isDataImported || needsUpdate) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-[3rem] shadow-2xl overflow-hidden border border-gray-100">
           <Onboarding />
        </div>
      </div>
    );
  }

  const getToastColors = () => {
    if (!toast) return { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-950', titleColor: 'text-indigo-800', iconBg: 'bg-indigo-100', iconColor: 'text-indigo-600' };
    switch (toast.type) {
      case 'quota':
        return {
          bg: 'bg-amber-50',
          border: 'border-amber-200',
          text: 'text-amber-900',
          titleColor: 'text-amber-800',
          iconBg: 'bg-amber-100',
          iconColor: 'text-amber-600'
        };
      case 'error':
        return {
          bg: 'bg-rose-50',
          border: 'border-rose-200',
          text: 'text-rose-950',
          titleColor: 'text-rose-900',
          iconBg: 'bg-rose-100',
          iconColor: 'text-rose-600'
        };
      case 'success':
        return {
          bg: 'bg-emerald-50',
          border: 'border-emerald-200',
          text: 'text-emerald-900',
          titleColor: 'text-emerald-800',
          iconBg: 'bg-emerald-100',
          iconColor: 'text-emerald-600'
        };
      default:
        return {
          bg: 'bg-indigo-50',
          border: 'border-indigo-200',
          text: 'text-indigo-950',
          titleColor: 'text-indigo-800',
          iconBg: 'bg-indigo-100',
          iconColor: 'text-indigo-600'
        };
    }
  };

  const getToastIcon = () => {
    if (!toast) return null;
    switch (toast.type) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5" />;
      case 'error':
        return <AlertCircle className="w-5 h-5" />;
      case 'quota':
        return <VolumeX className="w-5 h-5" />;
      default:
        return <Info className="w-5 h-5" />;
    }
  };

  const colors = getToastColors();

  return (
    <>
      <AnimatePresence>
        {toast && toast.visible && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-4 left-4 right-4 z-[9999] max-w-[calc(100vw-32px)] md:max-w-[400px] mx-auto ${colors.bg} border ${colors.border} ${colors.text} rounded-3xl shadow-xl p-4 flex items-start gap-3 select-none`}
          >
            <div className={`w-8 h-8 rounded-xl ${colors.iconBg} flex items-center justify-center ${colors.iconColor} shrink-0 mt-0.5`}>
              {getToastIcon()}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className={`text-xs font-black uppercase tracking-wider ${colors.titleColor}`}>{toast.title || 'Njoftim'}</h4>
              <p className="text-[11px] font-bold leading-relaxed mt-0.5 animate-fade-in">
                {toast.message}
              </p>
            </div>
            <button 
              onClick={() => setToast(prev => prev ? { ...prev, visible: false } : null)}
              className={`${colors.iconColor} hover:opacity-80 p-1 rounded-lg transition-colors cursor-pointer shrink-0`}
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {selectedCategory ? (
          <motion.div
             key="category-view"
             initial={{ opacity: 0, x: 100 }}
             animate={{ opacity: 1, x: 0 }}
             exit={{ opacity: 0, x: -100 }}
             className="h-full z-[100]"
          >
            <WordList 
              category={selectedCategory} 
              onBack={() => setSelectedCategory(null)} 
            />
          </motion.div>
        ) : (
          <MainLayout activeTab={activeTab} onTabChange={(tab) => {
            setActiveTab(tab);
            setSelectedCategory(null);
          }}>
            <AnimatePresence mode="wait">
              {activeTab === 'home' && (
                <motion.div
                  key="home"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                >
                  <HomeDashboard 
                    onSelectCategory={setSelectedCategory} 
                    onStartPractice={() => setActiveTab('practice')}
                  />
                </motion.div>
              )}

              {activeTab === 'practice' && (
                <motion.div
                  key="practice"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                  className="h-full"
                >
                  <PracticeDashboard 
                    onBackToHome={() => setActiveTab('home')}
                    onSelectCategory={setSelectedCategory}
                  />
                </motion.div>
              )}

              {activeTab === 'favorites' && (
                <motion.div
                  key="favorites"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                  className="h-full"
                >
                  <FavoritesView />
                </motion.div>
              )}

              {activeTab === 'stats' && (
                <motion.div
                  key="stats"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                  className="h-full"
                >
                  <StatsView />
                </motion.div>
              )}

              {activeTab === 'settings' && (
                <motion.div
                  key="settings"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2 }}
                  className="h-full"
                >
                  <SettingsView />
                </motion.div>
              )}
            </AnimatePresence>
          </MainLayout>
        )}
      </AnimatePresence>
    </>
  );
}

