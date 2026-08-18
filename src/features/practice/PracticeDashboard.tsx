import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Brain, 
  Volume2, 
  Play, 
  Check, 
  X, 
  Award, 
  RotateCcw, 
  HelpCircle, 
  Sparkles, 
  ChevronRight, 
  GraduationCap, 
  AlertCircle, 
  BookOpen, 
  VolumeX,
  Loader2,
  Timer,
  Gamepad2,
  Trophy,
  AlertTriangle,
  Bell,
  BellRing
} from 'lucide-react';
import { db, type Word, type Category } from '../../lib/db';
import { cn, showToast } from '../../lib/utils';
import { speak, stop } from '../../services/ttsService';
import { useAppStore } from '../../store/useAppStore';
import { MistakesVault } from './MistakesVault';
import { requestNotificationPermission, sendDueReviewNotification } from '../../services/notificationService';

interface PracticeDashboardProps {
  onBackToHome?: () => void;
  onSelectCategory?: (category: Category) => void;
}

type PracticeMode = 'select' | 'quiz' | 'flashcards' | 'speed_rush' | 'mistakes_vault';

export function PracticeDashboard({ onBackToHome, onSelectCategory }: PracticeDashboardProps) {
  const speedRushHighScore = useAppStore(state => state.speedRushHighScore);
  const { notificationsEnabled, notificationTime } = useAppStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalWordsCount, setTotalWordsCount] = useState(0);
  const [dueWordsCount, setDueWordsCount] = useState(0);
  const [weakWordsCount, setWeakWordsCount] = useState(0);
  const [mode, setMode] = useState<PracticeMode>('select');
  
  // Quiz specific states
  const [quizCategory, setQuizCategory] = useState<string>('all');
  const [quizQuestionsCount, setQuizQuestionsCount] = useState<number>(10);
  const [quizDirection, setQuizDirection] = useState<'en-sq' | 'sq-en'>('en-sq');
  const [quizWords, setQuizWords] = useState<Word[]>([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswerIdx, setSelectedAnswerIdx] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [options, setOptions] = useState<string[]>([]);
  const [quizComplete, setQuizComplete] = useState(false);
  const [quizHistory, setQuizHistory] = useState<{ word: Word; correct: boolean; chosen: string; answer: string; direction: 'en-sq' | 'sq-en' }[]>([]);

  // Flashcards (Active Recall) specific states
  const [flashcardWords, setFlashcardWords] = useState<Word[]>([]);
  const [currentFlashIdx, setCurrentFlashIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [flashcardsComplete, setFlashcardsComplete] = useState(false);
  const [reviewAllMode, setReviewAllMode] = useState(false);

  // Speed Rush (3-Min mini game) specific states
  const [rushWords, setRushWords] = useState<Word[]>([]);
  const [rushCurrentIdx, setRushCurrentIdx] = useState(0);
  const [rushOptions, setRushOptions] = useState<string[]>([]);
  const [rushCorrectAnswer, setRushCorrectAnswer] = useState('');
  const [rushTimeLeft, setRushTimeLeft] = useState(180); // 3 minutes = 180 seconds
  const [rushScore, setRushScore] = useState(0);
  const [rushCorrectCount, setRushCorrectCount] = useState(0);
  const [rushWrongCount, setRushWrongCount] = useState(0);
  const [rushCombo, setRushCombo] = useState(0);
  const [rushActive, setRushActive] = useState(false);
  const [rushComplete, setRushComplete] = useState(false);
  const [rushFeedback, setRushFeedback] = useState<'correct' | 'wrong' | null>(null);
  
  const [isPlaying, setIsPlaying] = useState<string | null>(null);
  const speakTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load initial statistics
  const loadStats = async () => {
    const allCategories = await db.categories.toArray();
    setCategories(allCategories);
    
    const count = await db.words.count();
    setTotalWordsCount(count);
    
    const now = Date.now();
    const dueWords = await db.words.where('next_review').belowOrEqual(now).toArray();
    setDueWordsCount(dueWords.length);

    const allWords = await db.words.toArray();
    const weakList = allWords.filter(w => (w.mistake_count && w.mistake_count > 0));
    setWeakWordsCount(weakList.length);
  };

  useEffect(() => {
    loadStats();
    return () => {
      stop();
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
    };
  }, []);

  const handlePlayAudio = async (text: string, lang: 'en' | 'sq', id: string, wordId?: string, type: 'word' | 'example' = 'word') => {
    setIsPlaying(id);
    try {
      await speak(text, lang, wordId, type);
    } catch (error) {
      console.error(error);
    } finally {
      setIsPlaying(null);
    }
  };

  // Launch custom flashcards drill from Mistakes Vault
  const startCustomFlashcards = (words: Word[]) => {
    if (words.length === 0) return;
    const shuffled = [...words].sort(() => 0.5 - Math.random());
    setFlashcardWords(shuffled);
    setCurrentFlashIdx(0);
    setIsFlipped(false);
    setFlashcardsComplete(false);
    setReviewAllMode(true);
    setMode('flashcards');

    if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
    speakTimerRef.current = setTimeout(() => {
      handlePlayAudio(shuffled[0].english, 'en', `fc-en-${shuffled[0].id}`, shuffled[0].id, 'word');
    }, 600);
  };

  // Launch custom quiz drill from Mistakes Vault
  const startCustomQuiz = async (words: Word[]) => {
    if (words.length < 4) {
      showToast("Duhen të paktën 4 fjalë të vështira për kuiz. Përdorni Kartelat Kujtese!", "info", "Kuiz i Gabimeve");
      return;
    }
    const shuffled = [...words].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, Math.min(10, shuffled.length));

    setQuizWords(selected);
    setCurrentQuestionIdx(0);
    setQuizScore(0);
    setIsAnswerSubmitted(false);
    setSelectedAnswerIdx(null);
    setQuizHistory([]);
    setQuizComplete(false);
    setMode('quiz');

    const allWords = await db.words.toArray();
    generateOptions(selected[0], allWords);
  };

  // --- MULTIPLE CHOICE QUIZ LOGIC ---
  const startQuiz = async () => {
    let sourceWords: Word[] = [];
    if (quizCategory === 'all') {
      sourceWords = await db.words.toArray();
    } else {
      sourceWords = await db.words.where('category_id').equals(quizCategory).toArray();
    }

    if (sourceWords.length < 4) {
      showToast("Kjo kategori nuk ka mjaftueshëm fjalë për të zhvilluar një kuiz (duhen të paktën 4 fjalë).", "error", "Kufizim Kuizi");
      return;
    }

    // Shuffle and pick questions count
    const shuffled = [...sourceWords].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, Math.min(quizQuestionsCount, sourceWords.length));
    
    setQuizWords(selected);
    setCurrentQuestionIdx(0);
    setQuizScore(0);
    setIsAnswerSubmitted(false);
    setSelectedAnswerIdx(null);
    setQuizComplete(false);
    setQuizHistory([]);
    setMode('quiz');
    
    generateOptions(selected[0], sourceWords);
  };

  const generateOptions = (currentWord: Word, allAvailableWords: Word[]) => {
    if (!currentWord) return;
    
    // Determine the translation required
    const currentDirection = getQuestionDirection(currentQuestionIdx);
    const correctAnswer = currentDirection === 'en-sq' ? currentWord.albanian : currentWord.english;
    
    // Get wrong options
    const wrongWords = allAvailableWords.filter(w => w.id !== currentWord.id);
    const shuffledWrongs = [...wrongWords].sort(() => 0.5 - Math.random());
    
    const wrongAnswers = shuffledWrongs.slice(0, 3).map(w => {
      return currentDirection === 'en-sq' ? w.albanian : w.english;
    });

    const combinedOptions = [correctAnswer, ...wrongAnswers];
    // Shuffle options
    setOptions(combinedOptions.sort(() => 0.5 - Math.random()));
  };

  const getQuestionDirection = (idx: number): 'en-sq' | 'sq-en' => {
    if (quizDirection === 'en-sq') return 'en-sq';
    if (quizDirection === 'sq-en') return 'sq-en';
    // Mixed: even indices are en-sq, odd are sq-en
    return idx % 2 === 0 ? 'en-sq' : 'sq-en';
  };

  const handleSelectAnswer = (idx: number) => {
    if (isAnswerSubmitted) return;
    setSelectedAnswerIdx(idx);
  };

  const submitAnswer = async () => {
    if (selectedAnswerIdx === null || isAnswerSubmitted) return;
    
    const currentWord = quizWords[currentQuestionIdx];
    const direction = getQuestionDirection(currentQuestionIdx);
    const correctAnswer = direction === 'en-sq' ? currentWord.albanian : currentWord.english;
    const selectedAnswer = options[selectedAnswerIdx];
    const isCorrect = selectedAnswer === correctAnswer;

    setIsAnswerSubmitted(true);

    if (isCorrect) {
      setQuizScore(prev => prev + 1);
    }

    // Capture history
    setQuizHistory(prev => [
      ...prev,
      {
        word: currentWord,
        correct: isCorrect,
        chosen: selectedAnswer,
        answer: correctAnswer,
        direction
      }
    ]);

    // Save to practice history (real database integration)
    await db.history.add({
      word_id: currentWord.id,
      success: isCorrect ? 1 : 0,
      timestamp: Date.now()
    });

    // Update Daily Target, Streak & XP
    useAppStore.getState().incrementDailyWords(1);
    useAppStore.getState().updateStreak();
    useAppStore.getState().addXp(isCorrect ? 10 : 2);

    // Update SRS algorithm & Mistake tracking in DB
    const currentStatus = currentWord.learned_status || 0;
    let nextStatus = currentStatus;
    let intervalDays = 1;

    let newMistakeCount = currentWord.mistake_count || 0;
    let lastMistakeDate = currentWord.last_mistake_date;

    if (isCorrect) {
      nextStatus = Math.min(2, currentStatus + 1);
      intervalDays = nextStatus === 2 ? 7 : 3;
      if (newMistakeCount > 0) {
        newMistakeCount = Math.max(0, newMistakeCount - 1);
      }
    } else {
      nextStatus = 0; // reset
      intervalDays = 1;
      newMistakeCount += 1;
      lastMistakeDate = Date.now();
    }

    const next_review = Date.now() + intervalDays * 24 * 60 * 60 * 1000;
    await db.words.update(currentWord.id, {
      learned_status: nextStatus,
      last_practiced: Date.now(),
      next_review,
      mistake_count: newMistakeCount,
      last_mistake_date: lastMistakeDate
    });

    // Speak correct pronunciation on answer reveal
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
    speakTimerRef.current = setTimeout(() => {
      if (direction === 'en-sq') {
        handlePlayAudio(currentWord.albanian, 'sq', `quiz-${currentWord.id}`, currentWord.id, 'word');
      } else {
        handlePlayAudio(currentWord.english, 'en', `quiz-${currentWord.id}`, currentWord.id, 'word');
      }
    }, 400);
  };

  const nextQuestion = () => {
    const nextIdx = currentQuestionIdx + 1;
    if (nextIdx < quizWords.length) {
      setCurrentQuestionIdx(nextIdx);
      setIsAnswerSubmitted(false);
      setSelectedAnswerIdx(null);
      // Retrieve original pool to select wrong choices
      const fetchWords = async () => {
        let sourceWords: Word[] = [];
        if (quizCategory === 'all') {
          sourceWords = await db.words.toArray();
        } else {
          sourceWords = await db.words.where('category_id').equals(quizCategory).toArray();
        }
        generateOptions(quizWords[nextIdx], sourceWords);
      };
      fetchWords();
    } else {
      setQuizComplete(true);
      loadStats(); // Reload statistics
    }
  };

  // --- FLASHCARDS ACTIVE RECALL LOGIC ---
  const startFlashcards = async (reviewAll: boolean = false) => {
    stop();
    setReviewAllMode(reviewAll);
    let queue: Word[] = [];
    
    if (reviewAll) {
      queue = await db.words.toArray();
    } else {
      const now = Date.now();
      queue = await db.words.where('next_review').belowOrEqual(now).toArray();
    }

    if (queue.length === 0) {
      showToast("Nuk ka fjalë të planifikuara për përsëritje tani!", "info", "Spaced Repetition");
      return;
    }

    // Shuffle cards
    setFlashcardWords([...queue].sort(() => 0.5 - Math.random()));
    setCurrentFlashIdx(0);
    setIsFlipped(false);
    setFlashcardsComplete(false);
    setMode('flashcards');

    // Auto speak the English word when card appears
    if (queue[0]) {
      setTimeout(() => {
        handlePlayAudio(queue[0].english, 'en', `fc-en-${queue[0].id}`, queue[0].id, 'word');
      }, 500);
    }
  };

  const handleFlipCard = () => {
    setIsFlipped(!isFlipped);
    const currentWord = flashcardWords[currentFlashIdx];
    if (!isFlipped && currentWord) {
      // Speak Albanian translation when flipped
      handlePlayAudio(currentWord.albanian, 'sq', `fc-sq-${currentWord.id}`, currentWord.id, 'word');
    }
  };

  const handleRecallFeedback = async (score: 'again' | 'hard' | 'easy') => {
    const currentWord = flashcardWords[currentFlashIdx];
    if (!currentWord) return;

    let success = 0;
    let nextStatus = currentWord.learned_status || 0;
    let intervalDays = 1;

    let newMistakeCount = currentWord.mistake_count || 0;
    let lastMistakeDate = currentWord.last_mistake_date;

    if (score === 'again') {
      success = 0;
      nextStatus = 0; // reset
      intervalDays = 1; // tomorrow
      newMistakeCount += 1;
      lastMistakeDate = Date.now();
    } else if (score === 'hard') {
      success = 1;
      nextStatus = Math.min(1, currentWord.learned_status || 0);
      intervalDays = 2; // in 2 days
    } else if (score === 'easy') {
      success = 1;
      nextStatus = Math.min(2, (currentWord.learned_status || 0) + 1);
      intervalDays = nextStatus === 2 ? 6 : 3; // 6 days if mastered, 3 days if learning
      if (newMistakeCount > 0) {
        newMistakeCount = Math.max(0, newMistakeCount - 1);
      }
    }

    const next_review = Date.now() + intervalDays * 24 * 60 * 60 * 1000;

    // Save to Database (Practice Session history)
    await db.history.add({
      word_id: currentWord.id,
      success,
      timestamp: Date.now()
    });

    // Update Daily Target, Streak & XP
    useAppStore.getState().incrementDailyWords(1);
    useAppStore.getState().updateStreak();
    useAppStore.getState().addXp(success === 1 ? 10 : 2);

    // Update Word Status & Mistakes in DB
    await db.words.update(currentWord.id, {
      learned_status: nextStatus,
      last_practiced: Date.now(),
      next_review,
      mistake_count: newMistakeCount,
      last_mistake_date: lastMistakeDate
    });

    // Go to next card
    setIsFlipped(false);
    const nextIdx = currentFlashIdx + 1;
    if (nextIdx < flashcardWords.length) {
      setCurrentFlashIdx(nextIdx);
      // Speak English of next word
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      speakTimerRef.current = setTimeout(() => {
        handlePlayAudio(flashcardWords[nextIdx].english, 'en', `fc-en-${flashcardWords[nextIdx].id}`, flashcardWords[nextIdx].id, 'word');
      }, 600);
    } else {
      setFlashcardsComplete(true);
      loadStats();
    }
  };



  // --- SPEED RUSH VOCABULARY GAME LOGIC ---
  useEffect(() => {
    let timerId: NodeJS.Timeout;
    if (rushActive && rushTimeLeft > 0) {
      timerId = setTimeout(() => {
        setRushTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (rushActive && rushTimeLeft === 0) {
      endRushGame();
    }
    return () => clearTimeout(timerId);
  }, [rushActive, rushTimeLeft]);

  const startRushGame = async () => {
    const allWords = await db.words.toArray();
    if (allWords.length < 4) {
      showToast("Gabim: Ju duhen të paktën 4 fjalë të regjistruara për të luajtur lojën e shpejtësisë.", "error", "Sistemi i Lojës");
      return;
    }
    
    const shuffledPool = [...allWords].sort(() => 0.5 - Math.random());
    setRushWords(shuffledPool);
    setRushCurrentIdx(0);
    setRushTimeLeft(180); // 3 minutes = 180 seconds
    setRushScore(0);
    setRushCorrectCount(0);
    setRushWrongCount(0);
    setRushCombo(0);
    setRushActive(true);
    setRushComplete(false);
    setRushFeedback(null);
    setMode('speed_rush');
    
    generateRushOptions(shuffledPool[0], allWords);
  };

  const generateRushOptions = (currentWord: Word, allAvailableWords: Word[]) => {
    if (!currentWord) return;
    
    const direction = Math.random() > 0.5 ? 'en-sq' : 'sq-en';
    const correctAnswer = direction === 'en-sq' ? currentWord.albanian : currentWord.english;
    
    const wrongWords = allAvailableWords.filter(w => w.id !== currentWord.id);
    const shuffledWrongs = [...wrongWords].sort(() => 0.5 - Math.random());
    const wrongAnswers = shuffledWrongs.slice(0, 3).map(w => {
      return direction === 'en-sq' ? w.albanian : w.english;
    });
    
    const combinedOptions = [correctAnswer, ...wrongAnswers];
    setRushOptions(combinedOptions.sort(() => 0.5 - Math.random()));
    setRushCorrectAnswer(correctAnswer);
  };

  const handleRushAnswer = async (selected: string) => {
    if (rushFeedback !== null || !rushActive) return;
    
    const currentWord = rushWords[rushCurrentIdx];
    const isCorrect = selected === rushCorrectAnswer;
    
    if (isCorrect) {
      setRushFeedback('correct');
      const newCombo = rushCombo + 1;
      setRushCombo(newCombo);
      
      const comboBonus = Math.floor(newCombo / 3) * 5;
      const pointsEarned = 10 + comboBonus;
      setRushScore(prev => prev + pointsEarned);
      setRushCorrectCount(prev => prev + 1);
      
      // Award +5 XP directly for each correct translation
      useAppStore.getState().addXp(5);

      if (currentWord && currentWord.mistake_count && currentWord.mistake_count > 0) {
        db.words.update(currentWord.id, {
          mistake_count: Math.max(0, currentWord.mistake_count - 1)
        }).catch(console.error);
      }
    } else {
      setRushFeedback('wrong');
      setRushCombo(0);
      setRushWrongCount(prev => prev + 1);
      setRushTimeLeft(prev => Math.max(0, prev - 5)); // 5 seconds penalty for mistake

      if (currentWord) {
        db.words.update(currentWord.id, {
          mistake_count: (currentWord.mistake_count || 0) + 1,
          last_mistake_date: Date.now()
        }).catch(console.error);
      }
    }
    
    setTimeout(async () => {
      setRushFeedback(null);
      const nextIdx = rushCurrentIdx + 1;
      const allWords = await db.words.toArray();
      
      if (nextIdx < rushWords.length) {
        setRushCurrentIdx(nextIdx);
        generateRushOptions(rushWords[nextIdx], allWords);
      } else {
        const reshuffledPool = [...allWords].sort(() => 0.5 - Math.random());
        setRushWords(reshuffledPool);
        setRushCurrentIdx(0);
        generateRushOptions(reshuffledPool[0], allWords);
      }
    }, 450);
  };

  const endRushGame = () => {
    setRushActive(false);
    setRushComplete(true);
    
    const levelUpXp = rushCorrectCount * 10;
    if (levelUpXp > 0) {
      useAppStore.getState().addXp(levelUpXp);
    }
    
    const currentHighScore = useAppStore.getState().speedRushHighScore;
    if (rushScore > currentHighScore) {
      useAppStore.getState().setSpeedRushHighScore(rushScore);
    }
  };

  return (
    <div className="min-h-full flex flex-col bg-gray-50 pb-24">
      {/* HEADER BAR */}
      <div className="bg-white px-6 py-5 border-b border-gray-100 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Praktikë Aktive</h1>
            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Kuize & Përsëritje</p>
          </div>
        </div>
        {mode !== 'select' && (
          <button 
            onClick={() => {
              stop();
              setMode('select');
            }}
            className="text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors bg-gray-100 font-sans px-3 py-1.5 rounded-xl block cursor-pointer"
          >
            Anulo
          </button>
        )}
      </div>

      <div className="flex-1 max-w-md w-full mx-auto p-5">
        <AnimatePresence mode="wait">

          {/* --- SELECT MODE OVERVIEW --- */}
          {mode === 'select' && (
            <motion.div 
              key="select-dashboard"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="space-y-6"
            >
              {/* TWO CORE MODES GRID */}
              <div className="grid grid-cols-1 gap-4">
                
                {/* 3. Speed Rush (3-Min Vocabulary Race) */}
                <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-rose-500/10 p-6 rounded-[2rem] border border-orange-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-orange-500 text-white rounded-2xl flex items-center justify-center shadow-md">
                        <Gamepad2 className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="font-black text-gray-900 text-lg">Gara Vokabulare: 3 Min ⚡</h3>
                        <p className="text-xs text-gray-500 font-semibold leading-tight">Lidh sa më shumë fjalë në 3 minuta!</p>
                      </div>
                    </div>
                    <div className="bg-orange-100/60 text-orange-850 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                      Rekordi: {speedRushHighScore} pts
                    </div>
                  </div>
                  
                  <div className="text-xs text-gray-650 leading-relaxed font-semibold pl-1">
                    Një mini-lojë kuiz mjaft ritmike dhe argëtuese! Për çdo përgjigje të saktë merr pikë dhe rrit combo-n. Kujdes: çdo gabim zbret 5 sekonda nga koha totale! 🕒
                  </div>

                  <button 
                    onClick={startRushGame}
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-1.5 transition-all select-none cursor-pointer text-sm shadow-md"
                  >
                    Fillo Mini-lojën 🎮
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Spaced Repetition Notification */}
                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-[2rem] p-6 shadow-xl shadow-indigo-100 relative overflow-hidden">
                  <div className="relative z-10 space-y-4">
                    <div className="bg-white/20 w-fit px-3 py-1 rounded-xl backdrop-blur-md flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase">
                      <Sparkles className="w-3.5 h-3.5" /> Përsëritje e Shpërndarë (SRS)
                    </div>
                    <div>
                      <h2 className="text-2xl font-black">
                        {dueWordsCount > 0 ? `${dueWordsCount} fjalë të prapambetura` : "S'ka fjalë për përsëritje!"}
                      </h2>
                      <p className="text-indigo-100 text-xs mt-1 font-medium max-w-[85%] leading-relaxed">
                        {dueWordsCount > 0 
                          ? "Truri juaj është gready të harrojë këto fjalë. Përsëritini ato tani për t'i fiksuar mirë përjetë!"
                          : "Ju i keni përsëritur të gjitha fjalët e planifikuara për sot! Punë e shkëlqyer!"}
                      </p>
                    </div>
                    
                    {dueWordsCount > 0 ? (
                      <button 
                        onClick={() => startFlashcards(false)}
                        className="bg-white text-indigo-600 font-bold px-6 py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-lg hover:bg-indigo-50 transition-all cursor-pointer select-none active:scale-95 text-xs"
                      >
                        <Play className="w-4 h-4 fill-indigo-600" />
                        Fillo Përsëritjen
                      </button>
                    ) : (
                      <button 
                        onClick={() => startFlashcards(true)}
                        className="bg-indigo-700/50 border border-white/20 text-white font-bold px-5 py-3 rounded-2xl flex items-center justify-center gap-2 hover:bg-indigo-700/70 transition-all cursor-pointer active:scale-95 text-xs"
                      >
                        <BookOpen className="w-4 h-4" />
                        Përsërit të gjitha ({totalWordsCount} fjalë)
                      </button>
                    )}
                  </div>
                  <div className="absolute -right-8 -bottom-8 w-44 h-44 bg-white/10 rounded-full blur-3xl" />
                  <div className="absolute -left-4 -top-4 w-28 h-28 bg-white/5 rounded-full blur-xl" />
                </div>

                {/* 1. Multiple Choice Settings Card */}
                <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">Kuiz me Shumë Zgjedhje</h3>
                      <p className="text-xs text-gray-400">Zgjidhni përkthimin e saktë nga fjalët</p>
                    </div>
                  </div>

                  {/* Settings Grid */}
                  <div className="space-y-3 pt-2 text-xs">
                    {/* Category Selector */}
                    <div className="space-y-1">
                      <label className="font-bold text-gray-500 uppercase tracking-widest pl-1">Kategoria</label>
                      <select 
                        value={quizCategory}
                        onChange={(e) => setQuizCategory(e.target.value)}
                        className="w-full bg-gray-50 border border-gray-100 rounded-xl px-3 py-3 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-100"
                      >
                        <option value="all">Të gjitha fjalët ({totalWordsCount})</option>
                        {categories.map(c => (
                          <option key={c.id} value={c.id}>{c.icon} {c.name_sq}</option>
                        ))}
                      </select>
                    </div>

                    {/* Direction Selector */}
                    <div className="space-y-1.5 pt-1 text-left">
                      <label className="font-bold text-gray-400 uppercase tracking-widest pl-1 text-[9px]">Drejtimi i Kuizit</label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['en-sq', 'sq-en'] as const).map((dir) => (
                          <button
                            key={dir}
                            type="button"
                            onClick={() => setQuizDirection(dir)}
                            className={cn(
                              "relative py-3 px-1.5 rounded-2xl border text-center font-bold text-xs transition-all cursor-pointer select-none active:scale-[0.98] outline-none overflow-hidden",
                              quizDirection === dir
                                ? "bg-indigo-600 border-indigo-650 text-white shadow-md"
                                : "bg-gray-50 border-gray-150 text-gray-600 hover:bg-gray-100/70"
                            )}
                          >
                            <span className="relative z-10 block">
                              {dir === 'en-sq' ? (
                                <>
                                  <span className="block text-[10px] font-extrabold truncate">Anglisht-Shqip</span>
                                  <span className="text-[11px] block mt-0.5">🇬🇧 ➔ 🇦🇱</span>
                                </>
                              ) : (
                                <>
                                  <span className="block text-[10px] font-extrabold truncate">Shqip-Anglisht</span>
                                  <span className="text-[11px] block mt-0.5">🇦🇱 ➔ 🇬🇧</span>
                                </>
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Count Selector */}
                    <div className="space-y-1.5 pt-1 text-left">
                      <label className="font-bold text-gray-400 uppercase tracking-widest pl-1 text-[9px]">Numri i Pyetjeve</label>
                      <div className="grid grid-cols-4 gap-2">
                        {([5, 10, 15, 20] as const).map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setQuizQuestionsCount(num)}
                            className={cn(
                              "relative py-3 rounded-2xl border text-center font-extrabold text-xs transition-all cursor-pointer select-none active:scale-[0.98] outline-none",
                              quizQuestionsCount === num
                                ? "bg-indigo-600 border-indigo-650 text-white shadow-md shadow-indigo-100"
                                : "bg-gray-50 border-gray-150 text-gray-600 hover:bg-gray-100/70"
                            )}
                          >
                            <span className="relative z-10">{num}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={startQuiz}
                    className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-1.5 hover:bg-emerald-700 transition-all select-none cursor-pointer text-sm shadow-md"
                  >
                    Fillo Kuizin
                    <ChevronRight className="w-4 h-4 animate-pulse" />
                  </button>
                </div>

                {/* 4. Smart Mistakes Vault ("Fjalët e Vështira" / Mistake Bank) */}
                <div className="bg-gradient-to-br from-rose-500/10 via-rose-500/5 to-amber-500/10 p-6 rounded-[2rem] border border-rose-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-rose-500 text-white rounded-2xl flex items-center justify-center shadow-md shadow-rose-200">
                        <AlertTriangle className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="font-black text-gray-900 text-lg">Banka e Gabimeve 🎯</h3>
                        <p className="text-xs text-gray-500 font-semibold leading-tight">Fjalët e Vështira me gabime</p>
                      </div>
                    </div>
                    <div className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                      weakWordsCount > 0 ? "bg-rose-100 text-rose-700 animate-pulse" : "bg-emerald-100 text-emerald-700"
                    )}>
                      {weakWordsCount > 0 ? `${weakWordsCount} të Vështira` : 'E Pastër ✓'}
                    </div>
                  </div>

                  <div className="text-xs text-gray-600 leading-relaxed font-semibold pl-1">
                    {weakWordsCount > 0 
                      ? `Keni ${weakWordsCount} fjalë të mbledhura automatikisht nga kuizet dhe kartelat që kërkojnë vëmendje. Stërvituni me to posaçërisht për t'i zotëruar!`
                      : "Shkëlqyeshëm! Çdo fjalë që gaboni gjatë praktikës do të ruhet automatikisht këtu për stërvitje të synuar."}
                  </div>

                  <button 
                    onClick={() => setMode('mistakes_vault')}
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 transition-all select-none cursor-pointer text-sm shadow-md"
                  >
                    <span>Hap Bankën e Gabimeve ({weakWordsCount})</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* 5. Dynamic Push Notification / Study Time Widget */}
                <div className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                      notificationsEnabled ? "bg-indigo-50 text-indigo-600" : "bg-gray-100 text-gray-400"
                    )}>
                      {notificationsEnabled ? <BellRing className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="font-extrabold text-gray-900 text-xs">Kujtesa Ditore SRS ({notificationTime || '20:00'})</h4>
                      <p className="text-[10px] text-gray-400 font-medium">
                        {notificationsEnabled ? 'Njoftimet inteligjente janë aktive' : 'Aktivizo kujtesën për fjalët e prapambetura'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      if (!notificationsEnabled) {
                        await requestNotificationPermission();
                      } else {
                        await sendDueReviewNotification(true);
                      }
                    }}
                    className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-[11px] rounded-xl transition-all cursor-pointer select-none active:scale-95 shrink-0"
                  >
                    {notificationsEnabled ? 'Testo' : 'Aktivizo'}
                  </button>
                </div>

                {/* 2. Active Recall Flashcard Deck Settings */}
                <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">Kartelat Aktive</h3>
                      <p className="text-xs text-gray-400">Vetë-vlerëso memorizimin dhe ripërsërit</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => startFlashcards(true)}
                    className="px-5 py-3.5 bg-indigo-50 hover:bg-indigo-100 font-bold rounded-2xl text-xs text-indigo-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer select-none"
                  >
                    Praktiko Kartelat
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>


              </div>
            </motion.div>
          )}

          {/* --- ACTIVE MULTIPLE CHOICE QUIZ --- */}
          {mode === 'quiz' && !quizComplete && quizWords.length > 0 && (
            <motion.div 
              key="quiz-mode"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              className="space-y-6"
            >
              {/* Progress HUD */}
              <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  Pyetja {currentQuestionIdx + 1} nga {quizWords.length}
                </span>
                <div className="flex-1 max-w-[50%] h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${((currentQuestionIdx) / quizWords.length) * 100}%` }}
                  />
                </div>
                <div className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1">
                  Saktë: {quizScore}/{currentQuestionIdx + (isAnswerSubmitted ? 1 : 0)}
                </div>
              </div>

              {/* Question Word Box */}
              <div 
                onClick={() => {
                  const word = quizWords[currentQuestionIdx];
                  const direction = getQuestionDirection(currentQuestionIdx);
                  if (direction === 'en-sq') {
                    handlePlayAudio(word.english, 'en', `quiz-${word.id}`, word.id, 'word');
                  } else {
                    handlePlayAudio(word.albanian, 'sq', `quiz-${word.id}`, word.id, 'word');
                  }
                }}
                className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm relative overflow-hidden flex flex-col items-center justify-center text-center space-y-4 cursor-pointer hover:border-indigo-200 hover:shadow-md active:scale-[0.99] transition-all select-none group"
              >
                <div className="flex items-center gap-1.5 bg-indigo-50 px-3 py-1.5 rounded-full text-indigo-600">
                  <span className="text-[10px] font-bold uppercase tracking-widest pl-0.5">
                    {getQuestionDirection(currentQuestionIdx) === 'en-sq' ? 'Përkthe në Shqip' : 'Përkthe në Anglisht'}
                  </span>
                  <Volume2 className="w-3.5 h-3.5 text-indigo-400 group-hover:text-indigo-600 group-hover:scale-110 transition-all" />
                </div>
                <h2 className="text-3xl font-black text-gray-900 mt-2 flex items-center justify-center gap-2">
                  {getQuestionDirection(currentQuestionIdx) === 'en-sq' 
                    ? quizWords[currentQuestionIdx].english 
                    : quizWords[currentQuestionIdx].albanian}
                  {isPlaying !== null ? (
                    <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                  ) : (
                    <Volume2 className="w-5 h-5 text-indigo-400 opacity-60 group-hover:opacity-100 transition-opacity shrink-0" />
                  )}
                </h2>
                {quizWords[currentQuestionIdx].phonetic && getQuestionDirection(currentQuestionIdx) === 'en-sq' && (
                  <p className="text-xs font-mono text-gray-400">/{quizWords[currentQuestionIdx].phonetic}/</p>
                )}
              </div>

              {/* Option Choices */}
              <div className="grid grid-cols-1 gap-3">
                {options.map((option, idx) => {
                  const currentWord = quizWords[currentQuestionIdx];
                  const direction = getQuestionDirection(currentQuestionIdx);
                  const correctAnswer = direction === 'en-sq' ? currentWord.albanian : currentWord.english;
                  const isCorrectAnswer = option === correctAnswer;
                  const isSelected = selectedAnswerIdx === idx;
                  
                  let buttonStyle = "bg-white border-gray-200 text-gray-800 hover:border-indigo-200 hover:bg-indigo-50/20";
                  let iconElement = null;

                  if (isAnswerSubmitted) {
                    if (isCorrectAnswer) {
                      buttonStyle = "bg-emerald-50 border-emerald-500 text-emerald-800 font-bold";
                      iconElement = <Check className="w-5 h-5 text-emerald-600 shrink-0" />;
                    } else if (isSelected) {
                      buttonStyle = "bg-rose-50 border-rose-500 text-rose-800 font-bold";
                      iconElement = <X className="w-5 h-5 text-rose-600 shrink-0" />;
                    } else {
                      buttonStyle = "bg-white border-gray-100 text-gray-350 opacity-50";
                    }
                  } else if (isSelected) {
                    buttonStyle = "bg-indigo-50 border-indigo-500 text-indigo-900 font-extrabold focus:ring-4 focus:ring-indigo-100";
                  }

                  return (
                    <motion.button
                      key={idx}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleSelectAnswer(idx)}
                      disabled={isAnswerSubmitted}
                      className={cn(
                        "w-full text-left p-5 rounded-2xl border text-sm font-semibold transition-all flex items-center justify-between gap-3 cursor-pointer",
                        buttonStyle
                      )}
                    >
                      <span>{option}</span>
                      {iconElement}
                    </motion.button>
                  );
                })}
              </div>

              {/* Action Button */}
              <div>
                {!isAnswerSubmitted ? (
                  <button
                    onClick={submitAnswer}
                    disabled={selectedAnswerIdx === null}
                    className={cn(
                      "w-full py-4 rounded-2xl text-sm font-bold shadow-md transition-all select-none text-center block",
                      selectedAnswerIdx !== null 
                        ? "bg-indigo-600 text-white cursor-pointer active:scale-95 hover:bg-indigo-700" 
                        : "bg-gray-200 text-gray-400 cursor-not-allowed"
                    )}
                  >
                    Dërgo Përgjigjen
                  </button>
                ) : (
                  <button
                    onClick={nextQuestion}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl text-sm shadow-md transition-all active:scale-95 select-none text-center block cursor-pointer"
                  >
                    {currentQuestionIdx < quizWords.length - 1 ? 'Pyetja Tjetër' : 'Shiko Rezultatet'}
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* --- QUIZ COMPLETE SCREEN --- */}
          {mode === 'quiz' && quizComplete && (
            <motion.div 
              key="quiz-summary"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <div className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm text-center space-y-6">
                <div className="w-20 h-20 bg-indigo-50 rounded-[2rem] flex items-center justify-center mx-auto text-indigo-600">
                  <Award className="w-10 h-10 animate-bounce" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-gray-900">Kuizi Përfundoi!</h2>
                  <p className="text-xs text-gray-400 font-bold uppercase mt-1 tracking-wider">Rezultatet e Studimit</p>
                </div>

                {/* Score Big Display */}
                <div className="flex justify-center items-baseline gap-1 bg-gray-50 py-4 px-6 rounded-2xl w-fit mx-auto">
                  <span className="text-4xl font-black text-indigo-600">{quizScore}</span>
                  <span className="text-sm font-bold text-gray-400">/ {quizWords.length} saktë</span>
                </div>

                <div className="text-sm font-medium text-gray-700 leading-relaxed">
                  {quizScore === quizWords.length 
                    ? "Perfekte! Keni kujtesë fotografike për këto fjalë. Mbajeni këtë ritëm! 🌟" 
                    : quizScore >= quizWords.length * 0.7 
                      ? "Shkëlqyeshëm! Keni mësuar pjesën më të madhe. Vazhdoni praktikoheni! 👍" 
                      : "Punë e mirë! Përsëritja është çelësi i suksesit. Provoni përsëri! 💪"}
                </div>

                <div className="flex gap-3 pt-2">
                  <button 
                    onClick={startQuiz}
                    className="flex-1 bg-indigo-600 text-white font-bold py-4 rounded-2xl text-xs hover:bg-indigo-700 transition-all select-none cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Bëj Sërish
                  </button>
                  <button 
                    onClick={() => setMode('select')}
                    className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-4 rounded-2xl text-xs transition-all select-none cursor-pointer"
                  >
                    Kthehu prapa
                  </button>
                </div>
              </div>

              {/* Review Incorrect Questions */}
              {quizHistory.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest pl-1">Shiko Gabimet (Gabim/Saktë)</h3>
                  <div className="space-y-2">
                    {quizHistory.map((item, idx) => (
                      <div 
                        key={idx} 
                        className={cn(
                          "bg-white p-4 rounded-2xl border flex items-center justify-between gap-4 shadow-xs",
                          item.correct ? "border-emerald-100 bg-emerald-50/5" : "border-rose-100 bg-rose-50/5"
                        )}
                      >
                        <div className="flex-1">
                          <p className="font-bold text-gray-900 text-sm">
                            {item.direction === 'en-sq' ? item.word.english : item.word.albanian} ➔ <span className={item.correct ? "text-emerald-700" : "text-rose-700"}>{item.chosen}</span>
                          </p>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">
                            Përgjigja e saktë: <span className="text-emerald-600">{item.answer}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => {
                              handlePlayAudio(item.word.english, 'en', `hist-en-${item.word.id}`, item.word.id, 'word');
                            }}
                            className="p-2 bg-indigo-50/50 text-indigo-600 hover:bg-indigo-100 rounded-xl transition-all cursor-pointer flex items-center justify-center"
                            title="English pronunciation"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              handlePlayAudio(item.word.albanian, 'sq', `hist-sq-${item.word.id}`, item.word.id, 'word');
                            }}
                            className="p-2 bg-emerald-50/50 text-emerald-600 hover:bg-emerald-100 rounded-xl transition-all cursor-pointer flex items-center justify-center"
                            title="Albanian pronunciation"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0",
                          item.correct ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                        )}>
                          {item.correct ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}



          {/* --- ACTIVE FLASHCARDS (ACTIVE RECALL) --- */}
          {mode === 'flashcards' && !flashcardsComplete && flashcardWords.length > 0 && (
            <motion.div 
              key="flashcards-mode"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6 flex flex-col justify-between"
            >
              {/* Progress Panel */}
              <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  Kartela {currentFlashIdx + 1} nga {flashcardWords.length}
                </span>
                <div className="flex-1 max-w-[60%] h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                    style={{ width: `${((currentFlashIdx) / flashcardWords.length) * 100}%` }}
                  />
                </div>
                <div className="bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                  Sasia: {flashcardWords.length - currentFlashIdx}
                </div>
              </div>

              {/* CARD CONTAINER (TACTILE DOUBLE SIDED FLIP) */}
              <div 
                onClick={handleFlipCard} 
                className="w-full h-80 relative cursor-pointer select-none group"
                style={{ perspective: 1000 }}
              >
                <motion.div
                  className="w-full h-full relative"
                  style={{ transformStyle: 'preserve-3d' }}
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{ duration: 0.4, ease: 'easeInOut' }}
                >
                  {/* FRONT SIDE (English) */}
                  <div 
                    className="absolute inset-0 bg-white rounded-[3rem] border border-gray-100 shadow-md p-8 flex flex-col justify-between"
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold text-indigo-500 uppercase tracking-widest pl-1">Shiko fjalën</span>
                      <HelpCircle className="w-5 h-5 text-gray-300 group-hover:text-indigo-400 transition-colors" />
                    </div>
                    
                    <div 
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayAudio(flashcardWords[currentFlashIdx].english, 'en', `fc-en-${flashcardWords[currentFlashIdx].id}`, flashcardWords[currentFlashIdx].id, 'word');
                      }}
                      className="text-center space-y-3 py-6 cursor-pointer hover:bg-gray-50/50 rounded-3xl p-3 px-6 border border-transparent hover:border-gray-100 transition-all select-none group"
                    >
                      <h2 className="text-3xl font-black text-gray-900 tracking-tight flex items-center justify-center gap-2">
                        {flashcardWords[currentFlashIdx].english}
                        <Volume2 className="w-5.5 h-5.5 text-indigo-400 group-hover:text-indigo-600 transition-colors shrink-0" />
                      </h2>
                      {flashcardWords[currentFlashIdx].phonetic && (
                        <p className="text-xs font-mono text-gray-400 font-semibold tracking-wider">
                          /{flashcardWords[currentFlashIdx].phonetic}/
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-center">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayAudio(flashcardWords[currentFlashIdx].english, 'en', `fc-en-${flashcardWords[currentFlashIdx].id}`, flashcardWords[currentFlashIdx].id, 'word');
                        }}
                        className="p-3.5 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-600 rounded-2xl transition-all active:scale-95"
                        disabled={isPlaying !== null}
                      >
                        {isPlaying === `fc-en-${flashcardWords[currentFlashIdx].id}` ? (
                          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                        ) : (
                          <Volume2 className="w-5 h-5" />
                        )}
                      </button>
                      <span className="text-[10px] text-gray-400 font-bold uppercase mt-2 tracking-wider">Kliko për ta kthyer</span>
                    </div>
                  </div>

                  {/* BACK SIDE (Albanian Translation) */}
                  <div 
                    className="absolute inset-0 bg-gradient-to-br from-indigo-50 to-white hover:from-indigo-50/70 rounded-[3rem] border border-indigo-100 shadow-md p-8 flex flex-col justify-between"
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest pl-1">Albanian</span>
                      <span className="text-xs font-mono text-gray-400 bg-white border border-gray-100 px-2.5 py-1 rounded-xl">Kthyer</span>
                    </div>

                    <div className="text-center space-y-3 py-4 flex flex-col items-center">
                      <div 
                        onClick={(e) => {
                          e.stopPropagation();
                          const word = flashcardWords[currentFlashIdx];
                          handlePlayAudio(word.albanian, 'sq', `fc-sq-${word.id}`, word.id, 'word');
                        }}
                        className="cursor-pointer hover:bg-indigo-100/30 rounded-3xl p-3 px-6 border border-transparent hover:border-indigo-100/50 transition-all inline-block mx-auto group"
                      >
                        <h2 className="text-3xl font-black text-indigo-900 flex items-center justify-center gap-2">
                          {flashcardWords[currentFlashIdx].albanian}
                          <Volume2 className="w-5.5 h-5.5 text-indigo-500 group-hover:text-indigo-700 transition-colors shrink-0" />
                        </h2>
                      </div>
                      
                      {/* Detailed Example Sentences */}
                      {flashcardWords[currentFlashIdx].example_sq && (
                        <div className="pt-4 max-w-[90%] mx-auto space-y-2 text-left border-t border-indigo-100/50 w-full">
                          <p className="text-xs text-gray-700 italic font-medium leading-relaxed">
                            "{flashcardWords[currentFlashIdx].example_sq}"
                          </p>
                          <p 
                            onClick={(e) => {
                              e.stopPropagation();
                              const word = flashcardWords[currentFlashIdx];
                              handlePlayAudio(word.example_en, 'en', `fc-en-ex-${word.id}`, word.id, 'example');
                            }}
                            className="text-[10px] text-gray-500 hover:text-indigo-600 cursor-pointer hover:underline leading-normal font-sans flex items-center gap-1.5 transition-colors p-1"
                            title="Play English translation example sentence"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span>"{flashcardWords[currentFlashIdx].example_en}"</span>
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-center items-center gap-3">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          const word = flashcardWords[currentFlashIdx];
                          handlePlayAudio(word.albanian, 'sq', `fc-sq-${word.id}`, word.id, 'word');
                        }}
                        className="p-3 bg-white border border-gray-100 hover:bg-gray-50 text-indigo-600 rounded-2xl transition-all flex items-center justify-center"
                        disabled={isPlaying !== null}
                      >
                        {isPlaying === `fc-sq-${flashcardWords[currentFlashIdx].id}` ? (
                          <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                        ) : (
                          <Volume2 className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* RECALL SCORING GATES (Leitner system) */}
              <div className="pt-2">
                {!isFlipped ? (
                  <button 
                    onClick={handleFlipCard}
                    className="w-full bg-indigo-600 text-white font-bold py-4 rounded-2xl block text-center select-none active:scale-95 shadow-md hover:bg-indigo-700 transition-colors cursor-pointer text-sm"
                  >
                    Trego Përkthimin (Show Card)
                  </button>
                ) : (
                  <div className="space-y-4">
                    <p className="text-center text-xs font-bold text-gray-400 uppercase tracking-wider">A e mbatët mend fjalën?</p>
                    <div className="grid grid-cols-3 gap-2">
                      <button 
                        onClick={() => handleRecallFeedback('again')}
                        className="bg-white border-2 border-rose-100 text-rose-600 hover:bg-rose-50/50 py-3.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer select-none active:scale-95 flex flex-col items-center gap-1 leading-tight"
                      >
                        <span>🔴 S'e dija</span>
                        <span className="text-[9px] text-rose-400 font-bold uppercase tracking-tighter">Përsërit</span>
                      </button>
                      <button 
                        onClick={() => handleRecallFeedback('hard')}
                        className="bg-white border-2 border-amber-100 text-amber-600 hover:bg-amber-50/50 py-3.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer select-none active:scale-95 flex flex-col items-center gap-1 leading-tight"
                      >
                        <span>🟡 Me Vështirë</span>
                        <span className="text-[9px] text-amber-400 font-bold uppercase tracking-tighter">Pas 2 ditësh</span>
                      </button>
                      <button 
                        onClick={() => handleRecallFeedback('easy')}
                        className="bg-white border-2 border-emerald-100 text-emerald-600 hover:bg-emerald-50/50 py-3.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer select-none active:scale-95 flex flex-col items-center gap-1 leading-tight"
                      >
                        <span>🟢 E Dija Lehtë</span>
                        <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-tighter">Pas 5 ditësh</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* --- FLASHCARDS COMPLETE SCREEN --- */}
          {mode === 'flashcards' && flashcardsComplete && (
            <motion.div 
              key="flashcards-summary"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm text-center space-y-6"
            >
              <div className="w-20 h-20 bg-indigo-50 rounded-[2rem] flex items-center justify-center mx-auto text-indigo-600">
                <Sparkles className="w-10 h-10 animate-pulse text-indigo-600" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-gray-900">Seanca Përfundoi!</h2>
                <p className="text-xs text-gray-400 font-bold uppercase mt-1 tracking-wider">Ripërsëritje e Shpërndarë</p>
              </div>

              <div className="text-sm font-medium text-gray-700 leading-relaxed max-w-[85%] mx-auto">
                Shkëlqyeshëm! Kujtesa juaj u forcua duke bërë ripërsëritje aktive të këtyre fjalëve. Kthimi i tyre pas intervalit rrit memorizimin afatgjatë.
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => startFlashcards(reviewAllMode)}
                  className="flex-1 bg-indigo-600 text-white font-bold py-4 rounded-2xl text-xs hover:bg-indigo-700 transition-all select-none cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Bëj Sërish
                </button>
                <button 
                  onClick={() => {
                    setMode('select');
                    loadStats();
                  }}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-4 rounded-2xl text-xs transition-all select-none cursor-pointer"
                >
                  Kthehu prapa
                </button>
              </div>
            </motion.div>
          )}



          {/* --- ACTIVE 3-MIN SPEED RUSH GAME --- */}
          {mode === 'speed_rush' && !rushComplete && rushWords.length > 0 && (
            <motion.div 
              key="speed-rush-game"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              {/* Progress and HUD bar */}
              <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                {/* Timer block with clean countdown circular effect or color change */}
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center transition-colors shadow-inner",
                    rushTimeLeft <= 30 ? "bg-rose-50 text-rose-500 animate-pulse" : "bg-orange-50 text-orange-500"
                  )}>
                    <Timer className="w-5 h-5 shrink-0" />
                  </div>
                  <div>
                    <span className="text-[9px] text-gray-400 font-black uppercase tracking-widest block leading-none">Koha e Mbetur</span>
                    <span className={cn(
                      "font-mono text-base font-black leading-none",
                      rushTimeLeft <= 30 ? "text-rose-600" : "text-gray-800"
                    )}>
                      {Math.floor(rushTimeLeft / 60)}:{(rushTimeLeft % 60).toString().padStart(2, '0')}
                    </span>
                  </div>
                </div>

                {/* Score and combo tier block */}
                <div className="text-right flex items-center gap-3">
                  {rushCombo >= 3 && (
                    <motion.div 
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: [1, 1.2, 1], opacity: 1 }}
                      className="bg-purple-100/80 text-purple-700 font-black text-[9px] px-2 py-0.5 rounded-lg uppercase tracking-wider border border-purple-200"
                    >
                      🔥 Combo {rushCombo}x
                    </motion.div>
                  )}
                  <div className="text-right">
                    <span className="text-[9px] text-gray-400 font-extrabold uppercase tracking-widest block leading-none">Pikët</span>
                    <span className="text-lg font-black text-orange-600 leading-none">{rushScore}</span>
                  </div>
                </div>
              </div>

              {/* Dynamic Answer Feedback Flash */}
              <div className="relative min-h-[140px] flex items-center justify-center p-8 bg-white rounded-[2rem] border border-gray-100 shadow-sm overflow-hidden text-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={rushCurrentIdx}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className="space-y-1 relative z-10"
                  >
                    <span className="text-[9px] text-orange-500 font-extrabold uppercase tracking-widest">Përkthe fjalën:</span>
                    <h2 className="text-2xl font-black text-gray-950 px-2 leading-tight">
                      {rushWords[rushCurrentIdx]?.english === rushCorrectAnswer 
                        ? rushWords[rushCurrentIdx]?.albanian 
                        : rushWords[rushCurrentIdx]?.english}
                    </h2>
                  </motion.div>
                </AnimatePresence>

                {/* Answer Feedback Color Flash overlay */}
                <AnimatePresence>
                  {rushFeedback && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.95 }}
                      exit={{ opacity: 0 }}
                      className={cn(
                        "absolute inset-0 flex items-center justify-center z-20 text-white font-black text-2xl uppercase tracking-wider",
                        rushFeedback === 'correct' ? "bg-emerald-500" : "bg-rose-500"
                      )}
                    >
                      {rushFeedback === 'correct' ? (
                        <div className="flex flex-col items-center gap-1">
                          <Check className="w-8 h-8" />
                          <span className="text-xs font-extrabold tracking-widest">E Saktë! +5 XP</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1">
                          <X className="w-8 h-8" />
                          <span className="text-xs font-extrabold tracking-widest">Gabim! -5s</span>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Speedy Options Selection Buttons */}
              <div className="grid grid-cols-2 gap-3">
                {rushOptions.map((opt, oIdx) => (
                  <button
                    key={oIdx}
                    onClick={() => handleRushAnswer(opt)}
                    disabled={rushFeedback !== null}
                    className="bg-white hover:bg-gray-50 border border-gray-150 hover:border-indigo-200 transition-all active:scale-[0.98] rounded-2xl py-3.5 px-3 font-extrabold text-gray-800 text-xs shadow-sm cursor-pointer min-h-[56px] flex items-center justify-center text-center"
                  >
                    {opt}
                  </button>
                ))}
              </div>

              {/* End early/Quit Game option */}
              <button
                onClick={endRushGame}
                className="w-full text-center text-[11px] font-black uppercase text-gray-400 hover:text-rose-500 transition-colors py-2 mt-2 cursor-pointer"
              >
                Mbyll lojën para kohe (Dorëzohu)
              </button>
            </motion.div>
          )}

          {/* --- SPEED RUSH SUMMARY GAME OVER SCREEN --- */}
          {mode === 'speed_rush' && rushComplete && (
            <motion.div 
              key="speed-rush-completed"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm text-center space-y-6"
            >
              {/* Retro Trophy or Star style Icon */}
              <div className="relative">
                <div className="w-20 h-20 bg-amber-50 rounded-[2rem] flex items-center justify-center mx-auto text-amber-500 shadow-md">
                  <Trophy className="w-10 h-10 text-amber-500 animate-bounce" />
                </div>
                {rushScore > (useAppStore.getState().speedRushHighScore || 0) && (
                  <div className="absolute -top-2 right-[25%] bg-rose-500 text-white font-black text-[9px] px-2.5 py-1 rounded-full uppercase tracking-widest shadow animate-pulse">
                    Rekord! 🏆
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-2xl font-black text-gray-900 leading-tight">Loja Përfundoi!</h2>
                <p className="text-xs text-orange-500 font-extrabold uppercase mt-1 tracking-wider">Garë Vokabulari 3 minuta</p>
              </div>

              {/* Performance Stats grid report */}
              <div className="grid grid-cols-3 gap-2 bg-gray-50/70 p-4 border border-gray-100 rounded-2xl">
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">Pikët</span>
                  <span className="text-sm font-black text-orange-600">{rushScore} pts</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">Saktë</span>
                  <span className="text-sm font-black text-emerald-600">{rushCorrectCount}</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">Gabime</span>
                  <span className="text-sm font-black text-rose-600">{rushWrongCount}</span>
                </div>
              </div>

              {/* Level / XP impact display */}
              <div className="p-4 bg-indigo-50 border border-indigo-150 rounded-2xl flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <Award className="w-5.5 h-5.5 text-indigo-600" />
                </div>
                <div>
                  <span className="text-[9px] text-indigo-500 font-extrabold uppercase tracking-widest block">XP i Ndarë dhe i Fituar!</span>
                  <p className="text-xs text-indigo-800 leading-normal font-black">
                    +{rushCorrectCount * 5 + (rushCorrectCount * 10)} XP u shtua në nivelin tuaj sot!
                  </p>
                </div>
              </div>

              {/* CTAs */}
              <div className="flex gap-3 pt-2">
                <button 
                  onClick={startRushGame}
                  className="flex-1 bg-orange-500 hover:bg-orange-650 text-white font-extrabold py-4 rounded-2xl text-xs transition-all select-none cursor-pointer flex items-center justify-center gap-1.5 shadow"
                >
                  <RotateCcw className="w-4 h-4" />
                  Luaj Sërish
                </button>
                <button 
                  onClick={() => {
                    setMode('select');
                    loadStats();
                  }}
                  className="flex-1 bg-gray-100/80 hover:bg-gray-200 text-gray-700 font-extrabold py-4 rounded-2xl text-xs transition-all select-none cursor-pointer"
                >
                  Kthehu prapa
                </button>
              </div>
            </motion.div>
          )}

          {/* --- MISTAKES VAULT (BANKA E GABIMEVE) --- */}
          {mode === 'mistakes_vault' && (
            <motion.div
              key="mistakes-vault-screen"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <MistakesVault
                onBack={() => {
                  setMode('select');
                  loadStats();
                }}
                onStartDrillFlashcards={(words) => {
                  startCustomFlashcards(words);
                }}
                onStartDrillQuiz={(words) => {
                  startCustomQuiz(words);
                }}
              />
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
