import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Volume2, Bookmark, BookmarkCheck, Search, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { db, type Word, type Category } from '../../lib/db';
import { cn } from '../../lib/utils';
import { speak, stop } from '../../services/ttsService';

interface WordListProps {
  category: Category;
  onBack: () => void;
}

export function WordList({ category, onBack }: WordListProps) {
  const [words, setWords] = useState<Word[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWord, setSelectedWord] = useState<Word | null>(null);
  const [isPlaying, setIsPlaying] = useState<string | null>(null);
  const lastPlayedIdRef = useRef<string | null>(null);

  useEffect(() => {
    const loadWords = async () => {
      const data = await db.words.where('category_id').equals(category.id).toArray();
      if (category.id === 'numbers') {
        data.sort((a, b) => {
          const isAOrdinal = a.id.startsWith('on');
          const isBOrdinal = b.id.startsWith('on');
          
          if (isAOrdinal && !isBOrdinal) return 1;
          if (!isAOrdinal && isBOrdinal) return -1;
          
          const numA = parseInt(a.id.replace(/^[a-z]+/, ''), 10);
          const numB = parseInt(b.id.replace(/^[a-z]+/, ''), 10);
          
          return numA - numB;
        });
      } else if (category.id === 'colors') {
        data.sort((a, b) => {
          const numA = parseInt(a.id.replace('co', ''), 10);
          const numB = parseInt(b.id.replace('co', ''), 10);
          
          const isAShape = !isNaN(numA) && numA >= 16;
          const isBShape = !isNaN(numB) && numB >= 16;
          
          if (isAShape && !isBShape) return 1;
          if (!isAShape && isBShape) return -1;
          
          if (!isNaN(numA) && !isNaN(numB)) {
            return numA - numB;
          }
          return 0;
        });
      } else if (category.id === 'time') {
        data.sort((a, b) => {
          const numA = parseInt(a.id.replace('t', ''), 10);
          const numB = parseInt(b.id.replace('t', ''), 10);

          const getPriority = (num: number) => {
            if (num >= 32 && num <= 38) return 1; // Days of week (t32 to t38)
            if (num >= 39 && num <= 50) return 2; // Months (t39 to t50)
            return 3; // Other words (t1 to t31)
          };

          const pA = getPriority(numA);
          const pB = getPriority(numB);

          if (pA !== pB) {
            return pA - pB;
          }

          return numA - numB;
        });
      }
      setWords(data);
    };
    loadWords();
  }, [category.id]);

  const toggleFavorite = async (word: Word) => {
    const newFav = word.is_favorite === 1 ? 0 : 1;
    await db.words.update(word.id, { is_favorite: newFav });
    setWords(prev => prev.map(w => w.id === word.id ? { ...w, is_favorite: newFav } : w));
    if (selectedWord?.id === word.id) {
      setSelectedWord(prev => prev ? { ...prev, is_favorite: newFav } : null);
    }
  };

  const handlePlayAudio = async (text: string, lang: 'en' | 'sq', id: string, wordId?: string, type: 'word' | 'example' = 'word') => {
    lastPlayedIdRef.current = id;
    setIsPlaying(id);
    try {
      await speak(text, lang, wordId, type);
    } catch (error) {
      console.error(error);
    } finally {
      if (lastPlayedIdRef.current === id) {
        setIsPlaying(null);
      }
    }
  };

  const handlePlayAll = async () => {
    if (isPlaying === 'play-all') return;
    lastPlayedIdRef.current = 'play-all';
    setIsPlaying('play-all');
    try {
      for (const word of filteredWords) {
        if (lastPlayedIdRef.current !== 'play-all') break;
        await speak(word.english, 'en', word.id, 'word');
        if (lastPlayedIdRef.current !== 'play-all') break;
        await new Promise(r => setTimeout(r, 500));
        if (lastPlayedIdRef.current !== 'play-all') break;
        await speak(word.albanian, 'sq', word.id, 'word');
        if (lastPlayedIdRef.current !== 'play-all') break;
        await new Promise(r => setTimeout(r, 1000));
      }
    } catch (error) {
      console.error(error);
    } finally {
      if (lastPlayedIdRef.current === 'play-all') {
        setIsPlaying(null);
      }
    }
  };

  const filteredWords = words.filter(w => 
    w.english.toLowerCase().includes(searchQuery.toLowerCase()) || 
    w.albanian.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentIndex = selectedWord ? filteredWords.findIndex(w => w.id === selectedWord.id) : -1;

  const handleNextWord = () => {
    if (currentIndex !== -1 && currentIndex < filteredWords.length - 1) {
      setSelectedWord(filteredWords[currentIndex + 1]);
    }
  };

  const handlePrevWord = () => {
    if (currentIndex > 0) {
      setSelectedWord(filteredWords[currentIndex - 1]);
    }
  };

  // Stop audio on unmount or category change
  useEffect(() => {
    return () => {
      stop();
    };
  }, [category.id]);

  // Stop audio when active word detail changes
  useEffect(() => {
    stop();
    lastPlayedIdRef.current = null;
    setIsPlaying(null);
  }, [selectedWord]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedWord) return;
      if (e.key === 'ArrowRight') {
        handleNextWord();
      } else if (e.key === 'ArrowLeft') {
        handlePrevWord();
      } else if (e.key === 'Escape') {
        setSelectedWord(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedWord, currentIndex, filteredWords]);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div 
        className="pt-12 pb-6 px-6 relative overflow-hidden"
        style={{ backgroundColor: `${category.color}EE` }}
      >
        <button onClick={onBack} className="relative z-10 p-2 bg-white/20 rounded-xl mb-4 hover:bg-white/30 transition-colors">
          <ArrowLeft className="w-6 h-6 text-white" />
        </button>
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">{category.name_sq}</h1>
            <p className="text-white/80 font-medium">{category.name_en} • {words.length} fjalë</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-5xl opacity-80">{category.icon}</span>
            <button 
              onClick={handlePlayAll}
              disabled={isPlaying === 'play-all'}
              className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-full text-white text-xs font-bold border border-white/30 hover:bg-white/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isPlaying === 'play-all' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Volume2 className="w-3 h-3" />}
              Dëgjo të gjitha (Play All)
            </button>
          </div>
        </div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4 blur-3xl" />
      </div>

      {/* Search inside category */}
      <div className="px-6 mt-2">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 flex items-center px-4 py-3">
          <Search className="w-5 h-5 text-gray-300 mr-2" />
          <input 
            type="text" 
            placeholder="Filtro fjalët..."
            className="flex-1 focus:outline-none text-gray-700 font-medium"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-3">
        {filteredWords.map((word) => (
          <motion.div
            key={word.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            onClick={() => setSelectedWord(word)}
            className="bg-gray-50 p-4 rounded-2xl flex items-center justify-between group cursor-pointer active:scale-95 transition-all"
          >
            <div>
              <p className="text-xs font-bold text-indigo-500 uppercase tracking-tighter mb-0.5">{word.english}</p>
              <h3 className="text-lg font-bold text-gray-900">{word.albanian}</h3>
              {word.phonetic && (
                <p className="text-[10px] font-mono text-indigo-300 font-bold tracking-wider mt-1">/ {word.phonetic} /</p>
              )}
            </div>
            <div className="flex items-center gap-2">
               <button 
                onClick={(e) => { e.stopPropagation(); toggleFavorite(word); }}
                className={cn("p-2 rounded-full transition-colors", word.is_favorite ? "text-rose-500 bg-rose-50" : "text-gray-300 hover:text-gray-400")}
               >
                {word.is_favorite ? <BookmarkCheck className="w-5 h-5 fill-rose-500" /> : <Bookmark className="w-5 h-5" />}
               </button>
               <div className="flex bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                 <button 
                  onClick={(e) => { e.stopPropagation(); handlePlayAudio(word.english, 'en', `${word.id}-en`, word.id, 'word'); }}
                  disabled={isPlaying === `${word.id}-en`}
                  className="p-2 hover:bg-indigo-50 transition-colors border-r border-gray-50 disabled:opacity-50"
                  title="English"
                 >
                    {isPlaying === `${word.id}-en` ? <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" /> : <span className="text-[10px] font-bold text-indigo-600">EN</span>}
                 </button>
                 <button 
                  onClick={(e) => { e.stopPropagation(); handlePlayAudio(word.albanian, 'sq', `${word.id}-sq`, word.id, 'word'); }}
                  disabled={isPlaying === `${word.id}-sq`}
                  className="p-2 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  title="Albanian"
                 >
                    {isPlaying === `${word.id}-sq` ? <Loader2 className="w-4 h-4 text-gray-400 animate-spin" /> : <span className="text-[10px] font-bold text-gray-400">SQ</span>}
                 </button>
               </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Word Detail Modal */}
      <AnimatePresence>
        {selectedWord && (
          <div className="fixed inset-0 z-50 flex items-end justify-center px-4 pb-8 bg-black/40 backdrop-blur-sm" onClick={() => setSelectedWord(null)}>
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="w-full max-w-sm bg-white rounded-[2.5rem] p-8 space-y-8 shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-indigo-600 font-bold tracking-widest text-sm uppercase">{selectedWord.english}</h4>
                  <h2 className="text-4xl font-bold text-gray-900 mt-1">{selectedWord.albanian}</h2>
                  {selectedWord.phonetic && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="px-3 py-1 bg-indigo-50 text-indigo-500 rounded-lg text-xs font-mono font-bold">
                        / {selectedWord.phonetic} /
                      </span>
                    </div>
                  )}
                </div>
                <button 
                  onClick={() => toggleFavorite(selectedWord)}
                  className={cn("p-4 rounded-3xl", selectedWord.is_favorite ? "bg-rose-50 text-rose-500" : "bg-gray-50 text-gray-300")}
                >
                  {selectedWord.is_favorite ? <BookmarkCheck className="w-8 h-8 fill-rose-500" /> : <Bookmark className="w-8 h-8" />}
                </button>
              </div>

              <div className="space-y-6">
                <div className="bg-gray-50 p-6 rounded-[2rem] border border-gray-100 italic space-y-3 relative group/example">
                  <p className="text-gray-700 leading-relaxed pr-8">"{selectedWord.example_sq}"</p>
                  <p className="text-gray-400 text-sm italic pr-8">"{selectedWord.example_en}"</p>
                  <button 
                    onClick={() => handlePlayAudio(selectedWord.example_en, 'en', `example-${selectedWord.id}`, selectedWord.id, 'example')}
                    disabled={isPlaying === `example-${selectedWord.id}`}
                    className="absolute top-6 right-6 p-2 bg-white rounded-full shadow-sm text-gray-400 hover:text-indigo-600 transition-colors"
                  >
                    {isPlaying === `example-${selectedWord.id}` ? <Loader2 className="w-4 h-4 animate-spin text-gray-400" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => handlePlayAudio(selectedWord.english, 'en', `modal-en-${selectedWord.id}`, selectedWord.id, 'word')}
                    disabled={isPlaying === `modal-en-${selectedWord.id}`}
                    className="flex-1 bg-indigo-600 h-20 rounded-[2rem] flex items-center justify-center gap-4 text-white font-bold text-xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-75"
                  >
                    {isPlaying === `modal-en-${selectedWord.id}` ? (
                      <Loader2 className="w-8 h-8 animate-spin" />
                    ) : (
                      <Volume2 className="w-8 h-8" />
                    )}
                    EN
                  </button>
                  <button 
                    onClick={() => handlePlayAudio(selectedWord.albanian, 'sq', `modal-sq-${selectedWord.id}`, selectedWord.id, 'word')}
                    disabled={isPlaying === `modal-sq-${selectedWord.id}`}
                    className="flex-1 bg-gray-100 h-20 rounded-[2rem] flex items-center justify-center gap-4 text-gray-700 font-bold text-xl hover:bg-gray-200 active:scale-95 transition-all disabled:opacity-75"
                  >
                    {isPlaying === `modal-sq-${selectedWord.id}` ? (
                      <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                    ) : (
                      <Volume2 className="w-8 h-8 text-gray-400" />
                    )}
                    SQ
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  onClick={handlePrevWord}
                  disabled={currentIndex <= 0}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-3.5 rounded-2xl text-xs font-bold transition-all border",
                    currentIndex > 0
                      ? "text-indigo-600 border-indigo-100 bg-indigo-50 hover:bg-indigo-100 active:scale-95"
                      : "text-gray-300 border-gray-100 bg-gray-50 cursor-not-allowed"
                  )}
                  title="Fjala e kaluar (Previous word)"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prapa (Prev)
                </button>

                <button 
                  onClick={() => setSelectedWord(null)}
                  className="px-4 py-3.5 text-gray-500 font-bold text-xs bg-gray-100 hover:bg-gray-200 hover:text-gray-700 rounded-2xl transition-all active:scale-95"
                  title="Mbyll (Close)"
                >
                  Mbyll (Close)
                </button>

                <button
                  onClick={handleNextWord}
                  disabled={currentIndex >= filteredWords.length - 1}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-3.5 rounded-2xl text-xs font-bold transition-all border",
                    currentIndex < filteredWords.length - 1
                      ? "text-indigo-600 border-indigo-100 bg-indigo-50 hover:bg-indigo-100 active:scale-95"
                      : "text-gray-300 border-gray-100 bg-gray-50 cursor-not-allowed"
                  )}
                  title="Fjala tjetër (Next word)"
                >
                  Tjetra (Next)
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
