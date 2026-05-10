import { db, type Word, type Category } from './db';
import { sampleDictionary } from '../assets/data/sample_dictionary';

export async function importDictionary(onProgress: (progress: number) => void): Promise<void> {
  const { categories, words } = sampleDictionary;
  
  // 1. Clear existing data if necessary (one-time import logic)
  await db.categories.clear();
  await db.words.clear();

  // 2. Import Categories
  await db.categories.bulkPut(categories);
  onProgress(10);

  // 3. Batch import words to maintain responsiveness
  const CHUNK_SIZE = 500;
  const wordEntries = words.map(w => ({
    ...w,
    is_favorite: 0,
    learned_status: 0,
    next_review: Date.now()
  }));

  for (let i = 0; i < wordEntries.length; i += CHUNK_SIZE) {
    const chunk = wordEntries.slice(i, i + CHUNK_SIZE);
    await db.words.bulkPut(chunk);
    
    const progress = 10 + Math.floor(((i + chunk.length) / wordEntries.length) * 90);
    onProgress(progress);
    
    // Tiny yield to main thread
    await new Promise(resolve => setTimeout(resolve, 0));
  }
}
