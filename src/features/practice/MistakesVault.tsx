import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, 
  Volume2, 
  Play, 
  RotateCcw, 
  CheckCircle2, 
  Trash2, 
  GraduationCap, 
  BookOpen, 
  Sparkles, 
  X, 
  Loader2, 
  Search,
  Check
} from 'lucide-react';
import { db, type Word } from '../../lib/db';
import { cn, showToast } from '../../lib/utils';
import { speak } from '../../services/ttsService';
import { useAppStore } from '../../store/useAppStore';

interface MistakesVaultProps {
  onBack: () => void;
  onStartDrillFlashcards: (words: Word[]) => void;
  onStartDrillQuiz: (words: Word[]) => void;
}

export function MistakesVault({ onBack, onStartDrillFlashcards, onStartDrillQuiz }: MistakesVaultProps) {
  const [weakWords, setWeakWords] = useState<Word[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState<string | null>(null);

  const loadWeakWords = async () => {
    setLoading(true);
    try {
      // Find words with mistake_count > 0, or recent failed attempts in history
      const all = await db.words.toArray();
      const mistakes = all.filter(w => (w.mistake_count && w.mistake_count > 0));
      // Sort by mistake count descending (most critical first)
      mistakes.sort((a, b) => (b.mistake_count || 0) - (a.mistake_count || 0));
      setWeakWords(mistakes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeakWords();
  }, []);

  const handlePlayAudio = async (text: string, lang: 'en' | 'sq', id: string, wordId?: string, type: 'word' | 'example' = 'word') => {
    setIsPlaying(id);
    try {
      await speak(text, lang, wordId, type);
    } catch (e) {
      console.error(e);
    } finally {
      setIsPlaying(null);
    }
  };

  const handleGraduateWord = async (word: Word, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await db.words.update(word.id, {
        mistake_count: 0,
        learned_status: Math.max(1, word.learned_status || 1),
        next_review: Date.now() + 3 * 24 * 60 * 60 * 1000 // In 3 days
      });
      useAppStore.getState().addXp(15);
      showToast(`"${word.albanian}" u diplomua me sukses nga Banka e Gabimeve! (+15 XP)`, 'success', 'Diplomim Fjalë');
      setWeakWords(prev => prev.filter(w => w.id !== word.id));
    } catch (error) {
      console.error(error);
    }
  };

  const handleClearAllGraduated = async () => {
    try {
      for (const word of weakWords) {
        await db.words.update(word.id, { mistake_count: 0 });
      }
      showToast("Të gjitha fjalët u pastruan nga Banka e Gabimeve!", "success", "Banka e Gabimeve");
      setWeakWords([]);
    } catch (e) {
      console.error(e);
    }
  };

  const filteredWords = weakWords.filter(w => 
    w.english.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.albanian.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-rose-900 via-rose-950 to-slate-900 text-white p-6 rounded-[2.5rem] shadow-xl shadow-rose-950/20 border border-rose-800/40 relative overflow-hidden">
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="bg-rose-500/20 backdrop-blur-md px-3.5 py-1.5 rounded-2xl flex items-center gap-2 border border-rose-400/20 text-rose-200 text-xs font-bold uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Banka e Gabimeve (Mistakes Vault)</span>
            </div>
            <button
              onClick={onBack}
              className="p-2 bg-white/10 hover:bg-white/20 text-rose-200 hover:text-white rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <h2 className="text-2xl font-black text-white">
              {weakWords.length > 0 ? `${weakWords.length} Fjalë të Vështira` : 'Banka e Gabimeve është e Pastër! 🎉'}
            </h2>
            <p className="text-rose-200/80 text-xs mt-1 font-medium leading-relaxed max-w-sm">
              {weakWords.length > 0
                ? 'Këto janë fjalët ku keni hasur vështirësi gjatë kuizeve ose kartelave. Stërvituni posaçërisht për t’i zotëruar!'
                : 'Bravo! Nuk keni fjalë me gabime të përsëritura. Çdo fjalë e gabuar në të ardhmen do të mblidhet automatikisht këtu.'}
            </p>
          </div>

          {weakWords.length > 0 && (
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onStartDrillFlashcards(weakWords)}
                className="bg-white text-rose-900 hover:bg-rose-50 font-black text-xs px-5 py-3 rounded-2xl transition-all shadow-md active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-rose-600" />
                <span>Karta Kujtese ({weakWords.length})</span>
              </button>

              {weakWords.length >= 4 && (
                <button
                  type="button"
                  onClick={() => onStartDrillQuiz(weakWords)}
                  className="bg-rose-600/80 hover:bg-rose-600 text-white font-extrabold text-xs px-5 py-3 rounded-2xl transition-all border border-rose-400/30 active:scale-95 flex items-center gap-2 cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Kuiz i Gabimeve</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Subtle decorative glow */}
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-rose-600/20 rounded-full blur-3xl" />
      </div>

      {/* Search and Action Bar */}
      {weakWords.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Filtro fjalët e vështira..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-gray-100 rounded-2xl py-3 pl-10 pr-3 text-xs font-semibold text-gray-800 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
            />
          </div>

          <button
            type="button"
            onClick={handleClearAllGraduated}
            className="p-3 bg-white border border-gray-100 hover:bg-gray-50 text-gray-400 hover:text-rose-600 rounded-2xl shadow-sm transition-colors text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            title="Pastro të gjitha"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* List of Weak Words */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
          <Loader2 className="w-8 h-8 text-rose-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-400 mt-3">Po ngarkohen fjalët e vështira...</p>
        </div>
      ) : weakWords.length === 0 ? (
        <div className="bg-white rounded-[2.5rem] p-10 text-center border border-gray-100 shadow-sm space-y-4">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-extrabold text-gray-900 text-lg">Asnjë fjalë e vështirë për momentin!</h3>
            <p className="text-xs text-gray-500 max-w-xs mx-auto mt-1 leading-relaxed">
              Vazhdoni me kuizet dhe stërvitjen. Nëse bëni gabime, ato do të regjistrohen këtu automatikisht.
            </p>
          </div>
          <button
            onClick={onBack}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs px-6 py-3.5 rounded-2xl shadow-md transition-all active:scale-95 cursor-pointer inline-block"
          >
            Kthehu te Praktika
          </button>
        </div>
      ) : filteredWords.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-gray-100 text-gray-400 text-xs font-bold">
          Nuk u gjet asnjë fjalë që përputhet me "{searchQuery}"
        </div>
      ) : (
        <div className="space-y-3">
          {filteredWords.map((word) => (
            <motion.div
              key={word.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between gap-3 hover:border-rose-100 transition-all group"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-rose-500 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                    ❌ {word.mistake_count || 1}x gabuar
                  </span>
                  {word.phonetic && (
                    <span className="text-[10px] text-gray-300 font-mono">
                      /{word.phonetic}/
                    </span>
                  )}
                </div>

                <div className="mt-1">
                  <h4 className="font-extrabold text-gray-900 text-base leading-tight">{word.albanian}</h4>
                  <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-0.5">{word.english}</p>
                </div>

                {word.example_sq && (
                  <p className="text-[11px] text-gray-400 italic mt-1.5 truncate">
                    "{word.example_sq}"
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Audio English */}
                <button
                  type="button"
                  onClick={() => handlePlayAudio(word.english, 'en', `vault-en-${word.id}`, word.id, 'word')}
                  className="p-2.5 bg-gray-50 hover:bg-indigo-50 text-indigo-600 rounded-xl transition-all cursor-pointer"
                  title="Dëgjo Anglisht"
                  disabled={isPlaying !== null}
                >
                  {isPlaying === `vault-en-${word.id}` ? (
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                {/* Audio Albanian */}
                <button
                  type="button"
                  onClick={() => handlePlayAudio(word.albanian, 'sq', `vault-sq-${word.id}`, word.id, 'word')}
                  className="p-2.5 bg-gray-50 hover:bg-emerald-50 text-emerald-600 rounded-xl transition-all cursor-pointer"
                  title="Dëgjo Shqip"
                  disabled={isPlaying !== null}
                >
                  {isPlaying === `vault-sq-${word.id}` ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                {/* Graduate Word Button */}
                <button
                  type="button"
                  onClick={(e) => handleGraduateWord(word, e)}
                  className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl transition-all flex items-center gap-1 text-[11px] font-extrabold cursor-pointer"
                  title="Diplomoi (E kam mësuar)"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span className="hidden sm:inline">Zotërova</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
