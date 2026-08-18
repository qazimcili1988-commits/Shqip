import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppStore, type LearningGoal } from '../../store/useAppStore';
import { importDictionary } from '../../lib/importService';
import { sampleDictionary } from '../../assets/data/sample_dictionary';
import { db } from '../../lib/db';
import { speak } from '../../services/ttsService';
import { 
  Loader2, 
  Languages, 
  CheckCircle2, 
  Plane, 
  Briefcase, 
  GraduationCap, 
  Globe2, 
  MessageCircle, 
  Clock, 
  Flame, 
  Trophy, 
  Sparkles, 
  Volume2, 
  ArrowRight, 
  Check, 
  Zap,
  Star,
  Compass
} from 'lucide-react';

interface GoalOption {
  id: LearningGoal;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badge: string;
}

const GOALS: GoalOption[] = [
  {
    id: 'travel',
    title: 'Udhëtime & Pushime',
    subtitle: 'Aeroporte, hotele, restorante & komunikim kudo në botë',
    icon: Plane,
    color: 'from-blue-500 to-cyan-500',
    badge: 'Popular'
  },
  {
    id: 'work',
    title: 'Punë & Karrierë',
    subtitle: 'Intervista, email-e zyrtare & avancim profesional',
    icon: Briefcase,
    color: 'from-emerald-500 to-teal-500',
    badge: 'Karrierë'
  },
  {
    id: 'conversation',
    title: 'Biseda të Përditshme',
    subtitle: 'Shprehje praktike dhe komunikim i rrjedhshëm me miq',
    icon: MessageCircle,
    color: 'from-indigo-500 to-purple-500',
    badge: 'Më e Kërkuara'
  },
  {
    id: 'living',
    title: 'Jetesë Jashtë Shtetit',
    subtitle: 'Integrim i shpejtë, shërbime publike & jetë sociale',
    icon: Globe2,
    color: 'from-amber-500 to-orange-500',
    badge: 'Diasporë'
  },
  {
    id: 'exam',
    title: 'Shkollë & Provime',
    subtitle: 'Gramatikë e saktë, teste & certifikime ndërkombëtare',
    icon: GraduationCap,
    color: 'from-rose-500 to-pink-500',
    badge: 'Akademike'
  }
];

interface TargetOption {
  minutes: number;
  words: number;
  label: string;
  tag: string;
  desc: string;
  color: string;
}

const TARGETS: TargetOption[] = [
  {
    minutes: 5,
    words: 5,
    label: '5 min / ditë',
    tag: 'I Qetë',
    desc: '5 fjalë të reja në ditë • Ideale për të ndërtuar zakon pa stres',
    color: 'border-emerald-200 bg-emerald-50/50 text-emerald-700'
  },
  {
    minutes: 10,
    words: 10,
    label: '10 min / ditë',
    tag: 'I Balancuar (E Rekomanduar)',
    desc: '10 fjalë në ditë • Rreth 300 fjalë në muaj me progres të shpejtë',
    color: 'border-indigo-300 bg-indigo-50/70 text-indigo-700'
  },
  {
    minutes: 15,
    words: 15,
    label: '15 min / ditë',
    tag: 'Intensiv',
    desc: '15 fjalë në ditë • Flasim lirshëm në kohë rekord',
    color: 'border-purple-300 bg-purple-50/50 text-purple-700'
  }
];

// Curated 3-word micro-lesson for Session 1 Quick Win
interface MicroLessonWord {
  id: string;
  english: string;
  albanian: string;
  phonetic: string;
  example_en: string;
  example_sq: string;
  quizQuestion: string;
  options: string[];
  correctAnswer: string;
}

const QUICK_WIN_LESSONS: Record<LearningGoal, MicroLessonWord[]> = {
  travel: [
    {
      id: 'qw-tr-1',
      english: 'Passport',
      albanian: 'Pasaporta',
      phonetic: '/ˈpæspɔːrt/',
      example_en: 'Where is my passport?',
      example_sq: 'Ku është pasaporta ime?',
      quizQuestion: 'Si përkthehet "Passport"?',
      options: ['Pasaporta', 'Valixhja', 'Bileta'],
      correctAnswer: 'Pasaporta'
    },
    {
      id: 'qw-tr-2',
      english: 'Hotel',
      albanian: 'Hotel',
      phonetic: '/hoʊˈtɛl/',
      example_en: 'I have a hotel reservation.',
      example_sq: 'Kam një rezervim në hotel.',
      quizQuestion: 'Zgjidhni përkthimin e saktë për "Hotel":',
      options: ['Restorant', 'Hotel', 'Aeroport'],
      correctAnswer: 'Hotel'
    },
    {
      id: 'qw-tr-3',
      english: 'Thank you',
      albanian: 'Faleminderit',
      phonetic: '/ˈθæŋk juː/',
      example_en: 'Thank you very much for your help.',
      example_sq: 'Shumë faleminderit për ndihmën tuaj.',
      quizQuestion: 'Si thuhet "Faleminderit" në Anglisht?',
      options: ['Please', 'Thank you', 'Excuse me'],
      correctAnswer: 'Thank you'
    }
  ],
  work: [
    {
      id: 'qw-wk-1',
      english: 'Meeting',
      albanian: 'Mbledhje',
      phonetic: '/ˈmiːtɪŋ/',
      example_en: 'We have a team meeting at 10 AM.',
      example_sq: 'Kemi një mbledhje ekipi në orën 10.',
      quizQuestion: 'Si përkthehet "Meeting"?',
      options: ['Mbledhje', 'Pauză', 'Puna'],
      correctAnswer: 'Mbledhje'
    },
    {
      id: 'qw-wk-2',
      english: 'Email',
      albanian: 'Email / Postë elektronike',
      phonetic: '/ˈiːmeɪl/',
      example_en: 'I sent you an important email.',
      example_sq: 'Të dërgova një email të rëndësishëm.',
      quizQuestion: 'Zgjidhni përkthimin e "Email":',
      options: ['Telefonatë', 'Email / Postë elektronike', 'Dokument'],
      correctAnswer: 'Email / Postë elektronike'
    },
    {
      id: 'qw-wk-3',
      english: 'Success',
      albanian: 'Sukses',
      phonetic: '/səkˈsɛs/',
      example_en: 'We wish you great success!',
      example_sq: 'Ju urojmë shumë sukses!',
      quizQuestion: 'Si thuhet "Sukses" në Anglisht?',
      options: ['Success', 'Project', 'Salary'],
      correctAnswer: 'Success'
    }
  ],
  conversation: [
    {
      id: 'qw-cv-1',
      english: 'Hello',
      albanian: 'Përshëndetje',
      phonetic: '/həˈloʊ/',
      example_en: 'Hello, how are you today?',
      example_sq: 'Përshëndetje, si jeni sot?',
      quizQuestion: 'Si përkthehet fjala "Hello"?',
      options: ['Mirupafshim', 'Përshëndetje', 'Natën e mirë'],
      correctAnswer: 'Përshëndetje'
    },
    {
      id: 'qw-cv-2',
      english: 'Thank you',
      albanian: 'Faleminderit',
      phonetic: '/ˈθæŋk juː/',
      example_en: 'Thank you very much for your help.',
      example_sq: 'Shumë faleminderit për ndihmën tuaj.',
      quizQuestion: 'Si thuhet "Faleminderit" në Anglisht?',
      options: ['Please', 'Thank you', 'Welcome'],
      correctAnswer: 'Thank you'
    },
    {
      id: 'qw-cv-3',
      english: 'Good morning',
      albanian: 'Mirëmëngjes',
      phonetic: '/ɡʊd ˈmɔːrnɪŋ/',
      example_en: 'Good morning, have a nice day!',
      example_sq: 'Mirëmëngjes, kalofshi një ditë të bukur!',
      quizQuestion: 'Zgjidhni përkthimin për "Good morning":',
      options: ['Mirëmbrëma', 'Mirëmëngjes', 'Mirëdita'],
      correctAnswer: 'Mirëmëngjes'
    }
  ],
  living: [
    {
      id: 'qw-lv-1',
      english: 'Supermarket',
      albanian: 'Supermarket',
      phonetic: '/ˈsuːpərmɑːrkɪt/',
      example_en: 'The supermarket is open.',
      example_sq: 'Supermarketi është i hapur.',
      quizQuestion: 'Si përkthehet "Supermarket"?',
      options: ['Supermarket', 'Farmaci', 'Banka'],
      correctAnswer: 'Supermarket'
    },
    {
      id: 'qw-lv-2',
      english: 'Address',
      albanian: 'Adresa',
      phonetic: '/əˈdrɛs/',
      example_en: 'What is your current address?',
      example_sq: 'Cila është adresa juaj aktuale?',
      quizQuestion: 'Zgjidhni përkthimin e saktë për "Address":',
      options: ['Numri', 'Adresa', 'Qyteti'],
      correctAnswer: 'Adresa'
    },
    {
      id: 'qw-lv-3',
      english: 'Thank you',
      albanian: 'Faleminderit',
      phonetic: '/ˈθæŋk juː/',
      example_en: 'Thank you for your kindness.',
      example_sq: 'Faleminderit për mirësinë tuaj.',
      quizQuestion: 'Si thuhet "Faleminderit" në Anglisht?',
      options: ['Thank you', 'Excuse me', 'Please'],
      correctAnswer: 'Thank you'
    }
  ],
  exam: [
    {
      id: 'qw-ex-1',
      english: 'Knowledge',
      albanian: 'Njohuri / Dituri',
      phonetic: '/ˈnɑːlɪdʒ/',
      example_en: 'Knowledge is power.',
      example_sq: 'Dija është fuqi.',
      quizQuestion: 'Si përkthehet "Knowledge"?',
      options: ['Njohuri / Dituri', 'Libër', 'Provim'],
      correctAnswer: 'Njohuri / Dituri'
    },
    {
      id: 'qw-ex-2',
      english: 'Practice',
      albanian: 'Praktikë',
      phonetic: '/ˈpræktɪs/',
      example_en: 'Practice makes perfect.',
      example_sq: 'Praktika të bën të përsosur.',
      quizQuestion: 'Zgjidhni përkthimin për "Practice":',
      options: ['Pyetje', 'Praktikë', 'Pushim'],
      correctAnswer: 'Praktikë'
    },
    {
      id: 'qw-ex-3',
      english: 'Excellent',
      albanian: 'E shkëlqyer',
      phonetic: '/ˈɛksələnt/',
      example_en: 'You did an excellent job!',
      example_sq: 'Keni bërë një punë të shkëlqyer!',
      quizQuestion: 'Si thuhet "E shkëlqyer" në Anglisht?',
      options: ['Good', 'Excellent', 'Simple'],
      correctAnswer: 'Excellent'
    }
  ]
};

type OnboardingStep = 
  | 'welcome' 
  | 'importing' 
  | 'goal_picker' 
  | 'target_picker' 
  | 'micro_lesson_intro'
  | 'micro_lesson_study' 
  | 'micro_lesson_quiz' 
  | 'quick_win_celebration';

export function Onboarding() {
  const [progress, setProgress] = useState(0);
  const { 
    isDataImported, 
    setIsDataImported, 
    setHasCompletedOnboarding, 
    currentDataVersion,
    learningGoal,
    setLearningGoal,
    dailyTarget,
    setDailyTarget,
    addXp,
    incrementDailyWords,
    updateStreak
  } = useAppStore();

  const needsUpdate = isDataImported && currentDataVersion !== sampleDictionary.app_info.version;
  const [step, setStep] = useState<OnboardingStep>(needsUpdate ? 'importing' : 'welcome');
  
  // Selected preferences
  const [selectedGoal, setSelectedGoal] = useState<LearningGoal>(learningGoal || 'conversation');
  const [selectedTarget, setSelectedTarget] = useState<number>(dailyTarget || 10);

  // Micro Lesson State
  const [lessonWordIdx, setLessonWordIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const lessonWords = QUICK_WIN_LESSONS[selectedGoal] || QUICK_WIN_LESSONS.conversation;
  const currentLessonWord = lessonWords[lessonWordIdx] || lessonWords[0];

  useEffect(() => {
    if (needsUpdate && step === 'importing' && progress === 0) {
      startImport();
    }
  }, [needsUpdate]);

  // Auto-play pronunciation when entering a word study screen
  useEffect(() => {
    if (step === 'micro_lesson_study' && currentLessonWord) {
      const timer = setTimeout(() => {
        handlePlayAudio(currentLessonWord.english, 'en');
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [step, lessonWordIdx]);

  const startImport = async () => {
    setStep('importing');
    try {
      await importDictionary((p) => setProgress(p));
      setIsDataImported(true, sampleDictionary.app_info.version);
      // Move straight to the 20-second setup quiz (Personalized Learning Path)
      setStep('goal_picker');
    } catch (error) {
      console.error('Import failed', error);
      setStep('goal_picker');
    }
  };

  const handlePlayAudio = async (text: string, lang: 'en' | 'sq') => {
    setIsPlayingAudio(true);
    try {
      await speak(text, lang, undefined, 'word');
    } catch (e) {
      console.error(e);
    } finally {
      setIsPlayingAudio(false);
    }
  };

  const handleSelectGoal = (goal: LearningGoal) => {
    setSelectedGoal(goal);
    setLearningGoal(goal);
  };

  const handleSelectTarget = (target: number) => {
    setSelectedTarget(target);
    setDailyTarget(target);
  };

  const handleAnswerQuestion = (option: string) => {
    if (selectedAnswer !== null) return; // prevent double taps
    setSelectedAnswer(option);
    const correct = option === currentLessonWord.correctAnswer;
    setIsAnswerCorrect(correct);

    // Audio reinforcement
    if (correct) {
      handlePlayAudio(currentLessonWord.english, 'en');
    }
  };

  const handleNextWordOrFinish = async () => {
    setSelectedAnswer(null);
    setIsAnswerCorrect(null);

    if (lessonWordIdx < lessonWords.length - 1) {
      setLessonWordIdx(prev => prev + 1);
      setStep('micro_lesson_study');
    } else {
      // Completed all 3 words in Session 1!
      // Award +50 XP bonus, activate 1-Day Streak, record initial 3 words learned
      addXp(50);
      incrementDailyWords(3);
      updateStreak();

      // Also record into real DB practice history
      try {
        for (const w of lessonWords) {
          await db.history.add({
            word_id: w.id,
            success: 1,
            timestamp: Date.now()
          });
        }
      } catch (e) {
        console.warn('History save in session 1', e);
      }

      setStep('quick_win_celebration');
    }
  };

  const handleFinishOnboarding = () => {
    setHasCompletedOnboarding(true);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[640px] p-6 sm:p-8 text-center bg-white">
      <AnimatePresence mode="wait">
        
        {/* STEP 1: WELCOME */}
        {step === 'welcome' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-6 max-w-sm"
          >
            <div className="relative inline-block">
              <div className="bg-indigo-600 p-5 rounded-[2rem] shadow-xl shadow-indigo-100 text-white">
                <Languages className="w-12 h-12" />
              </div>
              <span className="absolute -top-1 -right-1 bg-amber-400 text-amber-950 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow-sm">
                100% Offline
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl font-black text-gray-900 tracking-tight">Mirësevini në Shqip Mira</h1>
              <p className="text-sm text-gray-600 leading-relaxed">
                Mësoni Anglisht dhe Shqip me shqiptim autentik audio, spaced repetition dhe përvojë të personalizuar.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={startImport}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-4 px-8 rounded-2xl transition-all shadow-lg shadow-indigo-200 active:scale-98 flex items-center justify-center gap-2 text-base cursor-pointer"
              >
                <span>Fillo Personalizimin (20 sekonda)</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}

        {/* STEP 2: IMPORTING DATABASE */}
        {step === 'importing' && (
          <motion.div
            key="importing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-sm space-y-8"
          >
            <div className="relative flex items-center justify-center">
              <Loader2 className="w-20 h-20 text-indigo-600 animate-spin" />
              <span className="absolute text-sm font-black text-indigo-900">{progress}%</span>
            </div>
            <div className="space-y-3">
              <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden border border-gray-100 shadow-inner">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  className="h-full bg-indigo-600 transition-all duration-300"
                />
              </div>
              <p className="text-gray-600 font-semibold text-xs tracking-wide">
                Po shkarkohet fjalori offline & baza e të dhënave...
              </p>
            </div>
          </motion.div>
        )}

        {/* STEP 3: GOAL PICKER (Personalized Learning Path) */}
        {step === 'goal_picker' && (
          <motion.div
            key="goal_picker"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full max-w-md space-y-6 text-left"
          >
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full mb-1">
                <Compass className="w-3.5 h-3.5" />
                <span>Hapi 1 nga 2 • Personalizimi</span>
              </div>
              <h2 className="text-2xl font-black text-gray-900 leading-tight">Cili është qëllimi juaj kryesor?</h2>
              <p className="text-xs text-gray-500">
                Do të përshtatim fjalorin dhe ushtrimet posaçërisht për ju.
              </p>
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {GOALS.map((goal) => {
                const IconComponent = goal.icon;
                const isSelected = selectedGoal === goal.id;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => handleSelectGoal(goal.id)}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected 
                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm ring-2 ring-indigo-600/20' 
                        : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`p-2.5 rounded-xl bg-gradient-to-br ${goal.color} text-white shrink-0 shadow-sm`}>
                        <IconComponent className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-gray-900 text-sm">{goal.title}</h4>
                          <span className="text-[10px] font-extrabold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                            {goal.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 leading-tight mt-0.5">{goal.subtitle}</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-300'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep('target_picker')}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 px-6 rounded-2xl transition-all shadow-lg shadow-indigo-200 active:scale-98 flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <span>Vazhdo te Synimi Ditor</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* STEP 4: DAILY TARGET PICKER */}
        {step === 'target_picker' && (
          <motion.div
            key="target_picker"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full max-w-md space-y-6 text-left"
          >
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full mb-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Hapi 2 nga 2 • Synimi Ditor</span>
              </div>
              <h2 className="text-2xl font-black text-gray-900 leading-tight">Sa minuta dëshironi të mësoni në ditë?</h2>
              <p className="text-xs text-gray-500">
                Vetëm pak minuta çdo ditë garantojnë mësim të përhershëm dhe streak të fortë.
              </p>
            </div>

            <div className="space-y-3">
              {TARGETS.map((target) => {
                const isSelected = selectedTarget === target.minutes;
                return (
                  <button
                    key={target.minutes}
                    type="button"
                    onClick={() => handleSelectTarget(target.minutes)}
                    className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected 
                        ? `${target.color} border-2 shadow-sm ring-2 ring-indigo-500/10` 
                        : 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-800'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-base">{target.label}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected ? 'bg-white/80 text-gray-900' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {target.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">{target.desc}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-300'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep('micro_lesson_intro')}
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-extrabold py-3.5 px-6 rounded-2xl transition-all shadow-lg shadow-indigo-200 active:scale-98 flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <span>Fillo Mësimin e Parë (3 Fjalë)</span>
              <Sparkles className="w-4 h-4 text-amber-300" />
            </button>
          </motion.div>
        )}

        {/* STEP 5: MICRO LESSON INTRO */}
        {step === 'micro_lesson_intro' && (
          <motion.div
            key="micro_lesson_intro"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="space-y-6 max-w-sm"
          >
            <div className="bg-amber-50 p-5 rounded-[2.5rem] border border-amber-200/80 inline-block shadow-sm">
              <Zap className="w-12 h-12 text-amber-500 fill-amber-500" />
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black text-indigo-600 uppercase tracking-widest bg-indigo-50 px-3 py-1 rounded-full">
                Fitore e Menjëhershme (Quick Win)
              </span>
              <h2 className="text-2xl font-black text-gray-900 leading-tight">Mësimi Juaj i Parë</h2>
              <p className="text-xs text-gray-600 leading-relaxed">
                Le të mësojmë 3 fjalë kyçe për <strong className="text-gray-900">{GOALS.find(g => g.id === selectedGoal)?.title}</strong> tani. Përfundoje për të fituar <strong>+50 XP</strong> dhe <strong>Streak-un Ditor</strong>!
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setLessonWordIdx(0);
                setStep('micro_lesson_study');
              }}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-4 px-8 rounded-2xl transition-all shadow-lg shadow-indigo-200 active:scale-98 flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <span>Mëso Fjalën 1 nga 3</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* STEP 6: MICRO LESSON STUDY CARD */}
        {step === 'micro_lesson_study' && currentLessonWord && (
          <motion.div
            key={`study-${lessonWordIdx}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-sm space-y-6 text-left"
          >
            {/* Progress Header */}
            <div className="flex items-center justify-between text-xs font-bold text-gray-400">
              <span>Fjala {lessonWordIdx + 1} nga {lessonWords.length}</span>
              <div className="flex gap-1.5">
                {lessonWords.map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 rounded-full transition-all ${
                      i < lessonWordIdx 
                        ? 'w-6 bg-emerald-500' 
                        : i === lessonWordIdx 
                        ? 'w-6 bg-indigo-600' 
                        : 'w-2 bg-gray-200'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Word Card */}
            <div className="bg-gradient-to-b from-indigo-50/70 to-purple-50/50 border border-indigo-100 rounded-3xl p-6 shadow-sm space-y-4 text-center">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Anglisht</span>
                <h3 className="text-3xl font-black text-gray-900">{currentLessonWord.english}</h3>
                <span className="text-xs font-mono text-indigo-600/80">{currentLessonWord.phonetic}</span>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => handlePlayAudio(currentLessonWord.english, 'en')}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-full flex items-center gap-2 font-bold text-xs shadow-md shadow-indigo-200 transition-all active:scale-95 cursor-pointer"
                >
                  <Volume2 className={`w-4 h-4 ${isPlayingAudio ? 'animate-bounce' : ''}`} />
                  <span>Dëgjo Shqiptimin</span>
                </button>
              </div>

              <div className="pt-2 border-t border-indigo-100/80 space-y-1">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Shqip</span>
                <p className="text-xl font-extrabold text-indigo-900">{currentLessonWord.albanian}</p>
              </div>

              {/* Example sentence */}
              <div className="bg-white/80 rounded-2xl p-3 text-left space-y-0.5 border border-indigo-50">
                <p className="text-xs font-medium text-gray-800">"{currentLessonWord.example_en}"</p>
                <p className="text-[11px] text-gray-500">"{currentLessonWord.example_sq}"</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep('micro_lesson_quiz')}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 px-6 rounded-2xl transition-all shadow-lg shadow-indigo-200 active:scale-98 flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <span>E Kuptova • Testo Veten</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* STEP 7: MICRO LESSON QUIZ QUESTION */}
        {step === 'micro_lesson_quiz' && currentLessonWord && (
          <motion.div
            key={`quiz-${lessonWordIdx}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-sm space-y-5 text-left"
          >
            {/* Progress Header */}
            <div className="flex items-center justify-between text-xs font-bold text-gray-400">
              <span>Sfida {lessonWordIdx + 1} nga {lessonWords.length}</span>
              <span className="text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full text-[11px]">
                Zgjidhni Përgjigjen
              </span>
            </div>

            <div className="text-center space-y-2 py-2">
              <h3 className="text-lg font-bold text-gray-900">{currentLessonWord.quizQuestion}</h3>
              <div className="inline-block bg-gray-100 px-4 py-1.5 rounded-xl font-black text-indigo-900 text-xl">
                {currentLessonWord.english}
              </div>
            </div>

            {/* Options */}
            <div className="space-y-2.5">
              {currentLessonWord.options.map((opt) => {
                const isPicked = selectedAnswer === opt;
                const isCorrect = opt === currentLessonWord.correctAnswer;
                let btnStyle = 'border-gray-200 hover:border-indigo-200 bg-white hover:bg-gray-50 text-gray-800';

                if (selectedAnswer !== null) {
                  if (isCorrect) {
                    btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-extrabold ring-2 ring-emerald-400/30';
                  } else if (isPicked) {
                    btnStyle = 'border-rose-400 bg-rose-50 text-rose-900 font-medium';
                  } else {
                    btnStyle = 'opacity-50 border-gray-100 bg-gray-50';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={selectedAnswer !== null}
                    onClick={() => handleAnswerQuestion(opt)}
                    className={`w-full p-3.5 rounded-2xl border text-left font-bold text-sm transition-all flex items-center justify-between gap-2 cursor-pointer ${btnStyle}`}
                  >
                    <span>{opt}</span>
                    {selectedAnswer !== null && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Feedback Bar & Continue Button */}
            {selectedAnswer !== null && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 pt-2"
              >
                <div className={`p-3 rounded-2xl flex items-center gap-2.5 text-xs font-bold ${
                  isAnswerCorrect 
                    ? 'bg-emerald-100/70 text-emerald-800' 
                    : 'bg-amber-100/70 text-amber-900'
                }`}>
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {isAnswerCorrect 
                      ? 'E shkëlqyer! Përgjigje e saktë.' 
                      : `Përgjigjja e saktë është: "${currentLessonWord.correctAnswer}"`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNextWordOrFinish}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3.5 px-6 rounded-2xl transition-all shadow-lg shadow-emerald-200 active:scale-98 flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <span>
                    {lessonWordIdx < lessonWords.length - 1 
                      ? 'Vazhdo te Fjala Tjetër' 
                      : 'Shiko Shpërblimet & Përfundo'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* STEP 8: GUARANTEED QUICK WIN CELEBRATION */}
        {step === 'quick_win_celebration' && (
          <motion.div
            key="quick_win_celebration"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-6 max-w-sm"
          >
            <div className="relative inline-block">
              <div className="bg-gradient-to-tr from-amber-400 to-orange-400 p-5 rounded-[2.5rem] shadow-xl shadow-amber-200 text-white">
                <Trophy className="w-14 h-14" />
              </div>
              <span className="absolute -bottom-2 -right-2 bg-emerald-500 text-white text-xs font-black px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                <Check className="w-3.5 h-3.5 stroke-[3]" /> Mësimi 1
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                Urime! Fitore e Parë!
              </h2>
              <p className="text-xs text-gray-600 leading-relaxed">
                Përfundove mësimin tënd të parë dhe aktivizove profilin e personalizuar të mësimit.
              </p>
            </div>

            {/* Achievement Badges */}
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="bg-amber-50 border border-amber-200/80 p-3.5 rounded-2xl space-y-1">
                <div className="flex items-center gap-1.5 text-amber-700 font-extrabold text-xs">
                  <Zap className="w-4 h-4 fill-amber-500" />
                  <span>+50 XP Fitore</span>
                </div>
                <p className="text-[10px] text-amber-900/70">Bonusi i parë u shtua në profil</p>
              </div>

              <div className="bg-orange-50 border border-orange-200/80 p-3.5 rounded-2xl space-y-1">
                <div className="flex items-center gap-1.5 text-orange-700 font-extrabold text-xs">
                  <Flame className="w-4 h-4 fill-orange-500" />
                  <span>Dita 1 Streak</span>
                </div>
                <p className="text-[10px] text-orange-900/70">Zjarri ditor u ndez me sukses!</p>
              </div>
            </div>

            {/* Profile Plan Pill */}
            <div className="bg-indigo-50/70 border border-indigo-100 p-3 rounded-2xl flex items-center justify-between text-xs font-bold text-indigo-950">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-indigo-600 fill-indigo-600" />
                <span>Qëllimi: {GOALS.find(g => g.id === selectedGoal)?.title}</span>
              </div>
              <span className="bg-indigo-200/70 text-indigo-800 px-2 py-0.5 rounded-lg text-[10px]">
                {selectedTarget} min/ditë
              </span>
            </div>

            <button
              type="button"
              onClick={handleFinishOnboarding}
              className="w-full bg-gray-900 hover:bg-black text-white font-extrabold py-4 px-8 rounded-2xl transition-all shadow-xl active:scale-98 flex items-center justify-center gap-2 text-base cursor-pointer"
            >
              <span>Hyni në Shqip Mira</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}

