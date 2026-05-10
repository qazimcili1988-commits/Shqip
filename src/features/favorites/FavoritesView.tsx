import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bookmark, Search, BookmarkCheck, Volume2, Loader2, BookOpen, Smile } from 'lucide-react';
import { db, type Word } from '../../lib/db';
import { cn } from '../../lib/utils';
import { speak, stop } from '../../services/ttsService';

export function FavoritesView() {
  const [favorites, setFavorites] = useState<Word[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWord, setSelectedWord] = useState<Word | null>(null);
  const [isPlaying, setIsPlaying] = useState<string | null>(null);

  useEffect(() => {
    const loadFavorites = async () => {
      const data = await db.words.where('is_favorite').equals(1).toArray();
      setFavorites(data);
    };
    loadFavorites();
    return () => {
      stop();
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

  const removeFavorite = async (word: Word) => {
    await db.words.update(word.id, { is_favorite: 0 });
    setFavorites(prev => prev.filter(w => w.id !== word.id));
    if (selectedWord?.id === word.id) {
      setSelectedWord(null);
    }
  };

  const filteredFavs = favorites.filter(w => 
    w.english.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.albanian.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-white pb-24">
      {/* Header */}
      <div className="bg-white px-6 py-5 border-b border-gray-100 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500">
            <Bookmark className="w-6 h-6 fill-rose-500" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Të Ruajtura</h1>
            <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest">{favorites.length} fjalë të ruajtura</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-6 space-y-6 overflow-y-auto no-scrollbar">
        {/* Search */}
        <div className="relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-rose-500 transition-colors" />
          <input 
            type="text" 
            placeholder="Kërko midis fjalëve të ruajtura..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500 transition-all font-medium text-gray-700 placeholder:text-gray-300 text-sm"
          />
        </div>

        {/* List */}
        <AnimatePresence mode="popLayout">
          {filteredFavs.length > 0 ? (
            <div className="space-y-3">
              {filteredFavs.map((word) => (
                <motion.div
                  key={word.id}
                  layoutId={`fav-card-${word.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  onClick={() => setSelectedWord(word)}
                  className="bg-white border border-gray-100 rounded-[2rem] p-5 shadow-sm flex items-center justify-between gap-4 cursor-pointer hover:shadow-md hover:border-indigo-50 hover:bg-slate-50/50 transition-all group"
                >
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest">{word.english}</p>
                    <h3 className="text-lg font-bold text-gray-900 leading-tight">{word.albanian}</h3>
                  </div>

                  <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                    {/* Speakers */}
                    <button 
                      onClick={() => handlePlayAudio(word.english, 'en', `${word.id}-en`, word.id, 'word')}
                      className="p-3 bg-gray-50 hover:bg-gray-100 rounded-xl transition-all"
                      disabled={isPlaying !== null}
                    >
                      {isPlaying === `${word.id}-en` ? (
                        <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                      ) : (
                        <span className="text-[10.5px] font-extrabold text-indigo-600">EN</span>
                      )}
                    </button>
                    <button 
                      onClick={() => handlePlayAudio(word.albanian, 'sq', `${word.id}-sq`, word.id, 'word')}
                      className="p-3 bg-gray-50 hover:bg-gray-100 rounded-xl transition-all"
                      disabled={isPlaying !== null}
                    >
                      {isPlaying === `${word.id}-sq` ? (
                        <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" />
                      ) : (
                        <span className="text-[10.5px] font-extrabold text-emerald-600">SQ</span>
                      )}
                    </button>

                    {/* Unbookmark */}
                    <button 
                      onClick={() => removeFavorite(word)}
                      className="p-3 bg-rose-50 text-rose-500 rounded-xl transition-all hover:bg-rose-100"
                    >
                      <BookmarkCheck className="w-4 h-4 fill-rose-500" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center text-center py-16 px-4 space-y-4"
            >
              <div className="w-16 h-16 bg-gray-50 rounded-[1.5rem] flex items-center justify-center text-gray-300">
                <Bookmark className="w-8 h-8" />
              </div>
              <div>
                <p className="font-bold text-gray-500 text-sm">Nuk u gjet asnjë fjalë</p>
                <p className="text-xs text-gray-300 mt-1 max-w-[80%] mx-auto">
                  {searchQuery 
                    ? "Asnjë fjalë nuk përputhet me kërkesën tuaj më lart." 
                    : "Bookmark fjalët e reja ose të vështira që të shfaqen këtu për praktikë të dedikuar."}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedWord && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-end justify-center">
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="bg-white rounded-t-[3rem] w-full max-w-md p-8 pb-10 space-y-6"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-rose-500 font-bold tracking-widest text-[10px] uppercase">{selectedWord.english}</h4>
                  <h2 className="text-3xl font-black text-gray-900 mt-1">{selectedWord.albanian}</h2>
                  {selectedWord.phonetic && (
                    <p className="text-xs font-mono text-gray-400 font-bold tracking-wider mt-1">/ {selectedWord.phonetic} /</p>
                  )}
                </div>
                <button 
                  onClick={() => removeFavorite(selectedWord)}
                  className="p-4 rounded-3xl bg-rose-50 text-rose-500"
                >
                  <BookmarkCheck className="w-7 h-7 fill-rose-500" />
                </button>
              </div>

              {selectedWord.example_sq && (
                <div className="space-y-4">
                  <h3 className="text-xs font-extrabold text-gray-400 uppercase tracking-widest pl-1">Shembull (Example)</h3>
                  <div className="bg-gray-50 rounded-[2rem] p-6 relative group">
                    <p className="text-gray-700 leading-relaxed pr-8 font-medium">"{selectedWord.example_sq}"</p>
                    <p className="text-gray-400 text-xs italic pr-8 mt-1.5 font-sans">"{selectedWord.example_en}"</p>
                    
                    <button 
                      onClick={() => handlePlayAudio(selectedWord.example_en, 'en', `example-${selectedWord.id}`, selectedWord.id, 'example')}
                      className="absolute right-5 bottom-5 p-3 bg-white hover:bg-gray-100 rounded-2xl shadow-sm cursor-pointer"
                      disabled={isPlaying !== null}
                    >
                      {isPlaying === `example-${selectedWord.id}` ? (
                        <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-indigo-500" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Speaker Actions */}
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => handlePlayAudio(selectedWord.english, 'en', `modal-en-${selectedWord.id}`, selectedWord.id, 'word')}
                  disabled={isPlaying !== null}
                  className="flex items-center justify-center gap-2 py-4 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition-colors cursor-pointer select-none"
                >
                  {isPlaying === `modal-en-${selectedWord.id}` ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Volume2 className="w-5 h-5" />
                      Zëri Anglisht
                    </>
                  )}
                </button>
                <button 
                  onClick={() => handlePlayAudio(selectedWord.albanian, 'sq', `modal-sq-${selectedWord.id}`, selectedWord.id, 'word')}
                  disabled={isPlaying !== null}
                  className="flex items-center justify-center gap-2 py-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs transition-colors cursor-pointer select-none"
                >
                  {isPlaying === `modal-sq-${selectedWord.id}` ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Volume2 className="w-5 h-5" />
                      Zëri Shqip
                    </>
                  )}
                </button>
              </div>

              {/* Close */}
              <button 
                onClick={() => setSelectedWord(null)}
                className="w-full py-4 text-gray-400 hover:text-gray-600 transition-colors font-bold text-xs bg-gray-50 rounded-2xl block text-center cursor-pointer"
              >
                Mbyll
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
