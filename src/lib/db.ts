import Dexie, { type Table } from 'dexie';

export interface Category {
  id: string;
  name_en: string;
  name_sq: string;
  icon: string;
  color: string;
}

export interface Word {
  id: string;
  category_id: string;
  english: string;
  albanian: string;
  phonetic?: string;
  example_en: string;
  example_sq: string;
  audio: string;
  audio_example?: string;
  audio_blob?: Blob;
  audio_example_blob?: Blob;
  audio_en_blob?: Blob;
  audio_example_sq_blob?: Blob;
  is_favorite: number; // 0 or 1
  learned_status: number; // 0: new, 1: learning, 2: mastered
  last_practiced?: number; // timestamp
  next_review?: number; // timestamp for SRS
  mistake_count?: number; // count of mistakes made in quizzes/flashcards/speed rush
  last_mistake_date?: number; // timestamp of last mistake
}

export interface PracticeSession {
  id?: number;
  word_id: string;
  success: number;
  timestamp: number;
}

export class ShqipLinguaDB extends Dexie {
  categories!: Table<Category>;
  words!: Table<Word>;
  history!: Table<PracticeSession>;

  constructor() {
    super('ShqipLinguaDB');
    this.version(1).stores({
      categories: 'id, name_en, name_sq',
      words: 'id, category_id, english, albanian, is_favorite, learned_status, next_review',
      history: '++id, word_id, timestamp'
    });
    this.version(2).stores({
      words: 'id, category_id, english, albanian, is_favorite, learned_status, next_review, mistake_count'
    });
  }
}

export const db = new ShqipLinguaDB();
