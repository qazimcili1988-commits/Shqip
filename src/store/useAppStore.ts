import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface AppState {
  hasCompletedOnboarding: boolean;
  isDataImported: boolean;
  currentDataVersion: string | null;
  streak: number;
  lastActive: string | null;
  preferOffline: boolean;
  xp: number;
  speedRushHighScore: number;
  setHasCompletedOnboarding: (value: boolean) => void;
  setIsDataImported: (value: boolean, version: string) => void;
  updateStreak: () => void;
  setPreferOffline: (value: boolean) => void;
  addXp: (amount: number) => void;
  setSpeedRushHighScore: (score: number) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hasCompletedOnboarding: false,
      isDataImported: false,
      currentDataVersion: null,
      streak: 0,
      lastActive: null,
      preferOffline: true, // Default to true to be fully offline out-of-the-box
      xp: 0,                // Global gamified experience points
      speedRushHighScore: 0, // High score for the 3-minute vocabulary-rush game

      setHasCompletedOnboarding: (hasCompletedOnboarding) => set({ hasCompletedOnboarding }),
      setIsDataImported: (isDataImported, currentDataVersion) => set({ isDataImported, currentDataVersion }),
      setPreferOffline: (preferOffline) => set({ preferOffline }),
      
      addXp: (amount) => set((state) => ({ xp: state.xp + amount })),
      setSpeedRushHighScore: (speedRushHighScore) => set({ speedRushHighScore }),
      
      updateStreak: () => {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const last = get().lastActive;
        
        if (last === today) return;
        
        const lastDate = last ? new Date(last) : null;
        const diffDays = lastDate ? (now.getTime() - lastDate.getTime()) / (1000 * 3600 * 24) : 0;
        
        if (diffDays <= 1.5) {
          set((state) => ({ streak: state.streak + 1, lastActive: today }));
        } else {
          set({ streak: 1, lastActive: today });
        }
      },
    }),
    {
      name: 'shqiplingua-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
