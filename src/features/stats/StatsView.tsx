import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Trophy, 
  Flame, 
  Target, 
  Zap, 
  Sparkles, 
  CheckCircle2, 
  TrendingUp, 
  Calendar,
  Lock,
  ChevronRight
} from 'lucide-react';
import { db, type Word, type PracticeSession } from '../../lib/db';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';

export function StatsView() {
  const streak = useAppStore(state => state.streak);
  const [totalWords, setTotalWords] = useState(0);
  const [masteredWords, setMasteredWords] = useState(0);
  const [learningWords, setLearningWords] = useState(0);
  const [newWords, setNewWords] = useState(0);
  
  const [historyCount, setHistoryCount] = useState(0);
  const [successRate, setSuccessRate] = useState(100);
  const [recentSessions, setRecentSessions] = useState<(PracticeSession & { wordText?: string; isCorrect: boolean })[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      // Word counts
      const count = await db.words.count();
      setTotalWords(count);

      const mastered = await db.words.where('learned_status').equals(2).count();
      setMasteredWords(mastered);

      const learning = await db.words.where('learned_status').equals(1).count();
      setLearningWords(learning);

      const fresh = await db.words.where('learned_status').equals(0).count();
      setNewWords(fresh);

      // Audits from Practice session history
      const sessions = await db.history.reverse().limit(10).toArray();
      const allHistory = await db.history.toArray();
      setHistoryCount(allHistory.length);

      if (allHistory.length > 0) {
        const successful = allHistory.filter(h => h.success === 1).length;
        setSuccessRate(Math.round((successful / allHistory.length) * 100));
      }

      // Match words to recent sessions for detailed display
      const mappedSessions = await Promise.all(
        sessions.map(async (sess) => {
          const word = await db.words.get(sess.word_id);
          return {
            ...sess,
            wordText: word ? `${word.english} ➔ ${word.albanian}` : 'Fjalë e fshirë',
            isCorrect: sess.success === 1
          };
        })
      );
      setRecentSessions(mappedSessions);
    };

    fetchStats();
  }, []);

  const storeXp = useAppStore(state => state.xp);
  const speedRushHighScore = useAppStore(state => state.speedRushHighScore);

  // Calculate learning level and experience points
  const totalXP = storeXp + historyCount * 15 + masteredWords * 30;
  const currentLevel = Math.floor(totalXP / 200) + 1;
  const xpInCurrentLevel = totalXP % 200;
  const xpNeededForNextLevel = 200;
  const levelProgressPercentage = Math.min(100, Math.round((xpInCurrentLevel / xpNeededForNextLevel) * 100));
  const progressRatio = levelProgressPercentage;

  return (
    <div className="min-h-full bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-white px-6 py-5 border-b border-gray-100 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Statistikat</h1>
            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Përparimi juaj i mësimit</p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6 max-w-md mx-auto">
        
        {/* LEVEL & XP BLOCK */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <div className="space-y-1">
              <span className="text-[10px] text-indigo-500 font-extrabold uppercase tracking-widest">Niveli Juaj</span>
              <h2 className="text-2xl font-black text-gray-950">Niveli {currentLevel}</h2>
            </div>
            <div className="w-14 h-14 bg-gradient-to-tr from-indigo-500 to-purple-600 text-white font-black rounded-2xl flex items-center justify-center text-xl shadow-md">
              Lvl {currentLevel}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs text-gray-400 font-bold">
              <span>XP Total: {totalXP} XP ({xpInCurrentLevel} XP në këtë nivel)</span>
              <span>{progressRatio}%</span>
            </div>
            <div className="w-full h-3.5 bg-gray-100 rounded-full overflow-hidden p-0.5 border border-indigo-50">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${progressRatio}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="h-full bg-indigo-600 rounded-full"
              />
            </div>
            <p className="text-[10px] text-gray-400 font-medium pl-1 italic">Mësoni fjalë të reja, praktikoni kartelat apo luani lojëra për të rritur XP!</p>
          </div>
        </div>

        {/* METRICS STREAK GRID */}
        <div className="grid grid-cols-2 gap-4">
          {/* Streak Card */}
          <div className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col justify-between space-y-3">
            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500 shadow-inner">
              <Flame className="w-5 h-5 fill-orange-500" />
            </div>
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Ecuria (Streak)</p>
              <h3 className="text-2xl font-black text-gray-900 mt-1">{streak} {streak === 1 ? 'Ditë' : 'Ditë'}</h3>
            </div>
          </div>

          {/* Accuracy Card */}
          <div className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col justify-between space-y-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-500 shadow-inner">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Saktësia</p>
              <h3 className="text-2xl font-black text-gray-900 mt-1">{successRate}%</h3>
            </div>
          </div>

          {/* Sessions Card */}
          <div className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col justify-between space-y-3">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-500 shadow-inner">
              <Zap className="w-5 h-5 fill-indigo-500 text-indigo-500" />
            </div>
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Seancat e Kryera</p>
              <h3 className="text-2xl font-black text-gray-900 mt-1">{historyCount} herë</h3>
            </div>
          </div>

          {/* speedRushHighScore Card */}
          <div className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col justify-between space-y-3">
            <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 shadow-inner">
              <Sparkles className="w-5 h-5 fill-amber-500 text-amber-500 animate-pulse" />
            </div>
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Rekord Mini-loje</p>
              <h3 className="text-2xl font-black text-gray-900 mt-1">{speedRushHighScore} pts</h3>
            </div>
          </div>
        </div>

        {/* VOCABULARY STATUS PROGRESS CARD (BENTO BOX) */}
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm space-y-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-gray-900 text-base">Vokabulari i Mësuar</h3>
          </div>

          <div className="flex items-center justify-around gap-4 py-2">
            {/* Pie Circle Gauge using pure custom inline SVGs */}
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {/* Background Ring */}
                <circle cx="50" cy="50" r="40" stroke="#f3f4f6" strokeWidth="8" fill="none" />
                
                {/* Mastered Ring (Outer Ring layer) */}
                <circle 
                  cx="50" 
                  cy="50" 
                  r="40" 
                  stroke="#10b981" 
                  strokeWidth="8" 
                  fill="none" 
                  strokeDasharray={`${2 * Math.PI * 40}`}
                  strokeDashoffset={`${2 * Math.PI * 40 * (1 - (totalWords > 0 ? masteredWords / totalWords : 0))}`}
                  className="transition-all duration-1000 ease-out"
                />

                {/* Learning Ring (Overlap Ring layer) */}
                <circle 
                  cx="50" 
                  cy="50" 
                  r="32" 
                  stroke="#4f46e5" 
                  strokeWidth="6" 
                  fill="none" 
                  strokeDasharray={`${2 * Math.PI * 32}`}
                  strokeDashoffset={`${2 * Math.PI * 32 * (1 - (totalWords > 0 ? learningWords / totalWords : 0))}`}
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-base font-black text-gray-950">{totalWords}</span>
                <p className="text-[8px] text-gray-400 font-bold uppercase tracking-wider">Fjalë total</p>
              </div>
            </div>

            {/* Labels Indicators */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-emerald-500 rounded-full" />
                <div>
                  <p className="text-[10px] text-gray-400 font-bold leading-none">Përvetësuar</p>
                  <p className="text-sm font-black text-gray-900 mt-1">{masteredWords} <span className="text-[10px] font-bold text-emerald-500">({totalWords > 0 ? Math.round((masteredWords/totalWords)*100) : 0}%)</span></p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-indigo-500 rounded-full" />
                <div>
                  <p className="text-[10px] text-gray-400 font-bold leading-none">Duke Mësuar</p>
                  <p className="text-sm font-black text-gray-900 mt-1">{learningWords} <span className="text-[10px] font-bold text-indigo-500">({totalWords > 0 ? Math.round((learningWords/totalWords)*100) : 0}%)</span></p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gray-300 rounded-full" />
                <div>
                  <p className="text-[10px] text-gray-400 font-bold leading-none font-sans">Të Reja</p>
                  <p className="text-sm font-black text-gray-800 mt-1">{newWords} <span className="text-[10px] font-semibold text-gray-400">({totalWords > 0 ? Math.round((newWords/totalWords)*100) : 0}%)</span></p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RECENT RECALL TIMELINE */}
        <div className="space-y-3">
          <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-gray-400" />
            Historiku i Sëancave të Fundit
          </h3>
          
          <div className="space-y-2">
            {recentSessions.length > 0 ? (
              recentSessions.map((session, idx) => (
                <div 
                  key={session.id || idx}
                  className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-gray-800">{session.wordText}</p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider font-sans">
                      {new Date(session.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(session.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                  <div className={cn(
                    "text-xs px-2.5 py-1.5 font-bold rounded-xl flex items-center gap-1",
                    session.isCorrect ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                  )}>
                    {session.isCorrect ? "Saktë" : "Gabim"}
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-[2rem] border border-gray-100 p-8 text-center text-gray-400 text-xs italic">
                S'ka sesione të regjistruara akoma. Fillo mësimin apo zhvillo një kuiz!
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
