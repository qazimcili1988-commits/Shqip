import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppStore } from '../../store/useAppStore';
import { importDictionary } from '../../lib/importService';
import { sampleDictionary } from '../../assets/data/sample_dictionary';
import { Loader2, Languages, CheckCircle2 } from 'lucide-react';

export function Onboarding() {
  const [progress, setProgress] = useState(0);
  const { isDataImported, setIsDataImported, setHasCompletedOnboarding, currentDataVersion } = useAppStore();
  const needsUpdate = isDataImported && currentDataVersion !== sampleDictionary.app_info.version;
  const [status, setStatus] = useState<'welcome' | 'importing' | 'complete'>(needsUpdate ? 'importing' : 'welcome');

  useEffect(() => {
    if (needsUpdate && status === 'importing' && progress === 0) {
      startImport();
    }
  }, [needsUpdate]);

  const startImport = async () => {
    setStatus('importing');
    try {
      await importDictionary((p) => setProgress(p));
      setStatus('complete');
      setIsDataImported(true, sampleDictionary.app_info.version);
    } catch (error) {
      console.error('Import failed', error);
      // Recovery logic could go here
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[600px] p-8 text-center bg-white">
      <AnimatePresence mode="wait">
        {status === 'welcome' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <div className="bg-indigo-600 p-4 rounded-3xl shadow-xl inline-block">
              <Languages className="w-12 h-12 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 tracking-tight">Mirësevini në ShqipLingua</h1>
            <p className="text-lg text-gray-600 max-w-xs mx-auto">
              Master English and Albanian with our culturally authentic, offline experience.
            </p>
            <button
              onClick={startImport}
              className="mt-8 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-4 px-12 rounded-2xl transition-all shadow-lg hover:shadow-indigo-200 active:scale-95"
            >
              Filloni Tani (Start Now)
            </button>
          </motion.div>
        )}

        {status === 'importing' && (
          <motion.div
            key="importing"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm space-y-8"
          >
            <div className="relative flex items-center justify-center">
              <Loader2 className="w-24 h-24 text-indigo-600 animate-spin" />
              <span className="absolute text-sm font-bold text-indigo-800">{progress}%</span>
            </div>
            <div className="space-y-2">
              <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden border border-gray-50 shadow-inner">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  className="h-full bg-indigo-600"
                />
              </div>
              <p className="text-gray-500 font-medium italic text-sm">Zhbllokimi i njohurive (Unlocking knowledge)...</p>
            </div>
          </motion.div>
        )}

        {status === 'complete' && (
          <motion.div
            key="complete"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-6"
          >
            <CheckCircle2 className="w-20 h-20 text-emerald-500 mx-auto" />
            <h2 className="text-3xl font-bold text-gray-900">Gati për të filluar!</h2>
            <p className="text-gray-600">Dictionary loaded and accessible offline.</p>
            <button
              onClick={() => setHasCompletedOnboarding(true)}
              className="mt-8 bg-black text-white font-semibold py-4 px-12 rounded-2xl transition-all shadow-lg active:scale-95"
            >
              Hyni në ShqipLingua
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
