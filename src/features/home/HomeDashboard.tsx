import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Flame, 
  Trophy, 
  Play, 
  ChevronRight, 
  Volume2, 
  Loader2, 
  Bookmark, 
  BookmarkCheck, 
  Smartphone, 
  X,
  Target,
  Sparkles,
  Plane,
  Briefcase,
  GraduationCap,
  Globe2,
  MessageCircle,
  CheckCircle2,
  Edit3,
  AlertTriangle,
  Brain,
  Bell
} from 'lucide-react';
import { db, type Category, type Word } from '../../lib/db';
import { useAppStore, type LearningGoal } from '../../store/useAppStore';
import { speak } from '../../services/ttsService';
import { sendDueReviewNotification } from '../../services/notificationService';
import { cn } from '../../lib/utils';

interface HomeDashboardProps {
  onSelectCategory: (category: Category) => void;
  onStartPractice: () => void;
}

const GOAL_META: Record<LearningGoal, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  travel: { label: 'Udhëtime & Pushime', icon: Plane, color: 'text-blue-600 bg-blue-50 border-blue-200' },
  work: { label: 'Punë & Karrierë', icon: Briefcase, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  conversation: { label: 'Biseda Ditore', icon: MessageCircle, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
  living: { label: 'Jetesë Jashtë', icon: Globe2, color: 'text-amber-600 bg-amber-50 border-amber-200' },
  exam: { label: 'Shkollë & Provime', icon: GraduationCap, color: 'text-rose-600 bg-rose-50 border-rose-200' }
};

const SECTIONS = [
  { title: "Përshëndetje & Shoqëria", icon: "👋", categoryIds: ["greetings", "numbers", "time", "colors", "verbs", "adjectives"] },
  { title: "Jeta e Përditshme", icon: "🧺", categoryIds: ["home", "kitchen", "food", "shopping", "clothing"] },
  { title: "Njerëzit & Jeta Sociale", icon: "👨‍👩‍👧", categoryIds: ["family", "emotions", "personality", "communication"] },
  { title: "Mjedisi & Vendet", icon: "🌍", categoryIds: ["places", "directions", "transportation", "travel", "hotel", "nature", "animals"] },
  { title: "Trupi & Shëndeti", icon: "🏥", categoryIds: ["body", "health", "sports"] },
  { title: "Arsimi & Puna", icon: "🎓", categoryIds: ["education", "jobs", "technology"] },
  { title: "Vokabular i Zgjeruar", icon: "🧠", categoryIds: ["weather", "law", "abstract"] }
];

export function HomeDashboard({ onSelectCategory, onStartPractice }: HomeDashboardProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [dueWordsCount, setDueWordsCount] = useState<number>(0);
  const [weakWordsCount, setWeakWordsCount] = useState<number>(0);
  const { 
    streak, 
    learningGoal, 
    dailyTarget, 
    todayWordsLearned, 
    setLearningGoal, 
    setDailyTarget,
    xp 
  } = useAppStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Word[]>([]);
  const [isPlaying, setIsPlaying] = useState<string | null>(null);
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  
  // PWA banner states
  const [isInstallable, setIsInstallable] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(true);

  useEffect(() => {
    // Check if running in standalone display-mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                        (navigator as any).standalone === true;
    
    // Check if prompt is already stashed/available
    if ((window as any).deferredInstallPrompt && !isStandalone) {
      setIsInstallable(true);
    }

    const handlePwaInstallable = () => {
      const standalone = window.matchMedia('(display-mode: standalone)').matches || 
                         (navigator as any).standalone === true;
      if (!standalone) {
        setIsInstallable(true);
      }
    };

    window.addEventListener('pwa-installable', handlePwaInstallable);

    return () => {
      window.removeEventListener('pwa-installable', handlePwaInstallable);
    };
  }, []);

  const handleInstallApp = async () => {
    const promptEvent = (window as any).deferredInstallPrompt;
    if (!promptEvent) return;

    // Trigger standard browser install prompt
    promptEvent.prompt();
    
    const { outcome } = await promptEvent.userChoice;
    console.log(`[PWA Home] User response to installation: ${outcome}`);

    (window as any).deferredInstallPrompt = null;
    setIsInstallable(false);
  };

  useEffect(() => {
    const loadDashboardData = async () => {
      const data = await db.categories.toArray();
      setCategories(data);

      const now = Date.now();
      const due = await db.words.where('next_review').belowOrEqual(now).toArray();
      setDueWordsCount(due.length);

      const allWords = await db.words.toArray();
      const weak = allWords.filter(w => (w.mistake_count && w.mistake_count > 0));
      setWeakWordsCount(weak.length);
    };
    loadDashboardData();
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const performSearch = async () => {
      const q = searchQuery.toLowerCase().trim();
      const allWords = await db.words.toArray();
      const hits = allWords.filter(w => 
        w.english.toLowerCase().includes(q) ||
        w.albanian.toLowerCase().includes(q)
      ).slice(0, 8);
      setSearchResults(hits);
    };
    const timer = setTimeout(performSearch, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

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

  const handleToggleFavorite = async (word: Word, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextVal = word.is_favorite === 1 ? 0 : 1;
    await db.words.update(word.id, { is_favorite: nextVal });
    setSearchResults(prev => prev.map(w => w.id === word.id ? { ...w, is_favorite: nextVal } : w));
  };

  const targetCount = dailyTarget || 10;
  const currentLearned = todayWordsLearned || 0;
  const progressPercent = Math.min(100, Math.round((currentLearned / targetCount) * 100));
  const isGoalAchieved = currentLearned >= targetCount;

  const currentGoalMeta = GOAL_META[learningGoal || 'conversation'] || GOAL_META.conversation;
  const GoalIcon = currentGoalMeta.icon;

  return (
    <div className="p-6 space-y-8">
      {/* Header & Stats Bar */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Përshëndetje!</h2>
          <h1 className="text-2xl font-bold text-gray-900 leading-tight">Mirësevini në Shqip Mira</h1>
        </div>
        <div className="flex items-center gap-2">
          {/* XP Badge */}
          <div className="bg-amber-50 px-3.5 py-2 rounded-2xl flex items-center gap-1.5 border border-amber-100 shadow-sm shadow-amber-100">
            <Sparkles className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span className="font-extrabold text-xs text-amber-800">{xp || 0} XP</span>
          </div>

          {/* Streak Badge */}
          <div className="bg-orange-50 px-3.5 py-2 rounded-2xl flex items-center gap-1.5 border border-orange-100 shadow-sm shadow-orange-100">
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            <span className="font-bold text-xs text-orange-700">{streak}</span>
          </div>
        </div>
      </div>

      {/* Personalized Learning Path & Daily Target Card */}
      <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 rounded-[2rem] p-5 text-white shadow-xl shadow-indigo-950/20 border border-indigo-800/40 relative overflow-hidden">
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-white/10 backdrop-blur-md text-indigo-300">
                <GoalIcon className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-300/80">Qëllimi Im</span>
                <h3 className="text-sm font-extrabold text-white leading-none">{currentGoalMeta.label}</h3>
              </div>
            </div>
            
            <button
              type="button"
              onClick={() => setIsEditingGoal(!isEditingGoal)}
              className="text-[11px] font-bold text-indigo-300 hover:text-white bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Ndrysho</span>
            </button>
          </div>

          {/* Daily Target Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-indigo-200 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-amber-400" />
                Synimi Ditor: {currentLearned} / {targetCount} fjalë
              </span>
              <span className={isGoalAchieved ? 'text-emerald-400 font-extrabold flex items-center gap-1' : 'text-indigo-300'}>
                {isGoalAchieved ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                {progressPercent}%
              </span>
            </div>

            <div className="h-2.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/10 p-0.5 shadow-inner">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                className={`h-full rounded-full transition-all ${
                  isGoalAchieved 
                    ? 'bg-gradient-to-r from-emerald-400 to-teal-300' 
                    : 'bg-gradient-to-r from-amber-400 to-orange-400'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <p className="text-[11px] text-indigo-200/80">
              {isGoalAchieved 
                ? '🎉 Synimi i sotëm u përmbush! Vazhdoni për pikë ekstra.' 
                : `Edhe ${Math.max(0, targetCount - currentLearned)} fjalë për të arritur objektivin e sotëm.`}
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-xs px-4 py-2 rounded-xl transition-all shadow-md shadow-indigo-900/50 flex items-center gap-1.5 shrink-0 active:scale-95 cursor-pointer"
            >
              <span>{isGoalAchieved ? 'Praktiko' : 'Vazhdo'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Ambient subtle glow */}
        <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-indigo-500/20 rounded-full blur-3xl" />
      </div>

      {/* Goal Edit Quick Modal */}
      <AnimatePresence>
        {isEditingGoal && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white border border-indigo-100 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h4 className="font-extrabold text-sm text-gray-900">Përshtat Qëllimin & Synimin Ditor</h4>
                <button
                  onClick={() => setIsEditingGoal(false)}
                  className="p-1 hover:bg-gray-100 rounded-xl text-gray-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Learning Goals Selector */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Zgjidh Qëllimin</span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(GOAL_META) as LearningGoal[]).map((g) => {
                    const meta = GOAL_META[g];
                    const isCur = (learningGoal || 'conversation') === g;
                    const Icon = meta.icon;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setLearningGoal(g)}
                        className={`p-2.5 rounded-2xl border text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                          isCur 
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-sm' 
                            : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="truncate">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Target Selector */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Synimi Ditor i Fjalëve</span>
                <div className="grid grid-cols-3 gap-2">
                  {[5, 10, 15].map((t) => {
                    const isCur = (dailyTarget || 10) === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDailyTarget(t)}
                        className={`py-2 rounded-2xl border text-center text-xs font-extrabold transition-all cursor-pointer ${
                          isCur 
                            ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' 
                            : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {t} fjalë / ditë
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PWA Install Banner */}
      <AnimatePresence>
        {isInstallable && showInstallBanner && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            className="overflow-hidden"
          >
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 p-5 rounded-[2rem] relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm shadow-indigo-100/50">
              <div className="flex items-start gap-3.5 pr-4 md:pr-10">
                <div className="bg-indigo-600/10 p-3 rounded-2xl text-indigo-600 shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-gray-900 text-sm leading-tight">Instalo Shqip Mira si Aplikacion</h4>
                  <p className="text-[10px] text-gray-500 leading-relaxed max-w-sm">
                    Mësoni plotësisht offline me shpejtësi maksimale dhe pa vonesa shfletuesi direkt nga pajisja juaj.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="bg-indigo-600 hover:bg-indigo-700 font-extrabold text-[11px] text-white px-5 py-2.5 rounded-2xl shadow-md shadow-indigo-100 transition-all select-none active:scale-[0.98] cursor-pointer"
                >
                  Instalo
                </button>
                <button
                  type="button"
                  onClick={() => setShowInstallBanner(false)}
                  className="p-2.5 hover:bg-gray-200/50 rounded-2xl text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Practice & Dynamic SRS Re-engagement Card */}
      <motion.div 
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        onClick={onStartPractice}
        className={cn(
          "rounded-[2rem] p-6 text-white shadow-xl relative overflow-hidden group cursor-pointer transition-all border",
          dueWordsCount > 0 
            ? "bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 border-indigo-500/50 shadow-indigo-200/50" 
            : "bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 border-indigo-800/40 shadow-slate-900/20"
        )}
      >
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="bg-white/20 w-fit p-2.5 rounded-2xl backdrop-blur-md flex items-center gap-2">
              <Brain className="w-5 h-5 text-white" />
              <span className="text-xs font-black uppercase tracking-wider text-white">
                {dueWordsCount > 0 ? 'Përsëritje e Planifikuar (SRS)' : 'Stërvitje Ditore'}
              </span>
            </div>

            {weakWordsCount > 0 && (
              <div className="bg-rose-500/30 border border-rose-300/40 backdrop-blur-md px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider text-rose-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />
                <span>{weakWordsCount} të Vështira</span>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xl font-black text-white leading-tight">
              {dueWordsCount > 0 
                ? `🧠 ${dueWordsCount} fjalë po presin për përsëritje sot!` 
                : 'Stërvitje & Spaced Repetition'}
            </h3>
            <p className="text-indigo-100/85 text-xs font-medium mt-1 leading-relaxed max-w-sm">
              {dueWordsCount > 0 
                ? 'Përsëritini ato para se të fillojë harresa e kujtesës sipas kurbës së Ebbinghaus.' 
                : 'Forconi memorizimin me kuize interaktive, kartela aktive dhe garën 3-minutëshe.'}
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button className="bg-white text-indigo-900 font-extrabold text-xs px-6 py-3 rounded-xl flex items-center justify-center gap-2 group-hover:bg-indigo-50 transition-colors shadow-md">
              <Play className="w-4 h-4 fill-indigo-900" />
              <span>{dueWordsCount > 0 ? 'Përsërit Tani' : 'Fillo Praktikën'}</span>
            </button>

            {dueWordsCount > 0 && (
              <span className="text-[11px] font-bold text-indigo-200">
                Koha e rekomanduar: ~3 min
              </span>
            )}
          </div>
        </div>
        
        <div className="absolute -right-8 -bottom-8 w-48 h-48 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all" />
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/5 rounded-full blur-xl" />
      </motion.div>

      {/* Global Search Bar */}
      <div className="relative group pt-2">
        <Search className="absolute left-4 top-[calc(50%+4px)] -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-indigo-600 transition-colors" />
        <input 
          type="text" 
          placeholder="Kërkoni fjalë... (Search words)" 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all font-medium text-gray-700 placeholder:text-gray-300"
        />

        {/* Live Search Droplist Overlay */}
        <AnimatePresence>
          {searchResults.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="absolute left-0 right-0 mt-3 bg-white rounded-3xl border border-gray-100 shadow-xl overflow-hidden z-20 max-h-[360px] overflow-y-auto no-scrollbar"
            >
              <div className="p-3 border-b border-gray-50 bg-gray-50 flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider pl-4">
                <span>Rezultatet ({searchResults.length})</span>
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="text-indigo-500 hover:text-indigo-700 cursor-pointer">
                    Pastro
                  </button>
                )}
              </div>
              <div className="divide-y divide-gray-50">
                {searchResults.map((word) => (
                  <div 
                    key={word.id}
                    className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors gap-3"
                  >
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{word.english}</p>
                      <h4 className="font-bold text-gray-900 mt-0.5">{word.albanian}</h4>
                      {word.phonetic && <span className="text-[10px] text-gray-300 font-mono">/{word.phonetic}/</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Play EN */}
                      <button 
                        onClick={() => handlePlayAudio(word.english, 'en', `search-en-${word.id}`, word.id, 'word')}
                        className="p-2.5 bg-gray-50 hover:bg-gray-100 rounded-xl transition-all"
                        disabled={isPlaying !== null}
                      >
                        {isPlaying === `search-en-${word.id}` ? (
                          <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                        ) : (
                          <span className="text-[10px] font-bold text-indigo-500">EN</span>
                        )}
                      </button>

                      {/* Play SQ */}
                      <button 
                        onClick={() => handlePlayAudio(word.albanian, 'sq', `search-sq-${word.id}`, word.id, 'word')}
                        className="p-2.5 bg-gray-50 hover:bg-gray-100 rounded-xl transition-all"
                        disabled={isPlaying !== null}
                      >
                        {isPlaying === `search-sq-${word.id}` ? (
                          <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" />
                        ) : (
                          <span className="text-[10px] font-bold text-emerald-500">SQ</span>
                        )}
                      </button>

                      {/* Bookmark Toggle */}
                      <button 
                        onClick={(e) => handleToggleFavorite(word, e)}
                        className="p-2.5 rounded-xl hover:bg-rose-50 hover:text-rose-500 text-gray-400 transition-all"
                      >
                        {word.is_favorite === 1 ? (
                          <BookmarkCheck className="w-5 h-5 text-rose-500 fill-rose-500" />
                        ) : (
                          <Bookmark className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Categorized Sections */}
      <div className="space-y-12 pb-24">
        {SECTIONS.map((section) => {
          const sectionCategories = categories
            .filter(cat => section.categoryIds.includes(cat.id))
            .sort((a, b) => section.categoryIds.indexOf(a.id) - section.categoryIds.indexOf(b.id));
          if (sectionCategories.length === 0) return null;

          return (
            <div key={section.title} className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <span className="text-xl">{section.icon}</span>
                <h3 className="text-xl font-bold text-gray-900">{section.title}</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {sectionCategories.map((cat, idx) => (
                  <motion.div
                    key={cat.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onSelectCategory(cat)}
                    className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-pointer group relative overflow-hidden"
                  >
                    <div 
                      className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-inner mb-4 transition-all group-hover:scale-110 group-hover:rotate-3"
                      style={{ backgroundColor: `${cat.color}15` }}
                    >
                      {cat.icon}
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 leading-tight text-lg">{cat.name_sq}</h4>
                      <p className="text-xs text-gray-400 font-bold uppercase mt-1 tracking-widest">{cat.name_en}</p>
                    </div>

                    <div 
                      className="absolute top-0 right-0 w-32 h-32 -translate-y-1/2 translate-x-1/2 rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity"
                      style={{ backgroundColor: cat.color }}
                    />
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
