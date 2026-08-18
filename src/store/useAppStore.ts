import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type LearningGoal = 'travel' | 'work' | 'exam' | 'living' | 'conversation';

interface AppState {
  hasCompletedOnboarding: boolean;
  isDataImported: boolean;
  currentDataVersion: string | null;
  streak: number;
  lastActive: string | null;
  preferOffline: boolean;
  xp: number;
  speedRushHighScore: number;
  
  // Personalized Learning Path & Retention Goals
  learningGoal: LearningGoal;
  dailyTarget: number; // 5, 10, or 15 words/day
  todayWordsLearned: number;
  lastGoalDate: string | null;

  // Spaced Repetition & Re-engagement Notifications
  notificationsEnabled: boolean;
  notificationTime: string; // e.g. "20:00"
  lastNotificationSentDate: string | null;
  
  setHasCompletedOnboarding: (value: boolean) => void;
  setIsDataImported: (value: boolean, version: string) => void;
  updateStreak: () => void;
  setPreferOffline: (value: boolean) => void;
  addXp: (amount: number) => void;
  setSpeedRushHighScore: (score: number) => void;
  setLearningGoal: (goal: LearningGoal) => void;
  setDailyTarget: (target: number) => void;
  incrementDailyWords: (count?: number) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setNotificationTime: (time: string) => void;
  setLastNotificationSentDate: (date: string | null) => void;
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
      
      learningGoal: 'conversation',
      dailyTarget: 10,
      todayWordsLearned: 0,
      lastGoalDate: null,

      notificationsEnabled: false,
      notificationTime: '20:00',
      lastNotificationSentDate: null,

      setHasCompletedOnboarding: (hasCompletedOnboarding) => set({ hasCompletedOnboarding }),
      setIsDataImported: (isDataImported, currentDataVersion) => set({ isDataImported, currentDataVersion }),
      setPreferOffline: (preferOffline) => set({ preferOffline }),
      
      addXp: (amount) => set((state) => ({ xp: state.xp + amount })),
      setSpeedRushHighScore: (speedRushHighScore) => set({ speedRushHighScore }),

      setLearningGoal: (learningGoal) => set({ learningGoal }),
      setDailyTarget: (dailyTarget) => set({ dailyTarget }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      setNotificationTime: (notificationTime) => set({ notificationTime }),
      setLastNotificationSentDate: (lastNotificationSentDate) => set({ lastNotificationSentDate }),
      
      incrementDailyWords: (count = 1) => {
        const today = new Date().toISOString().split('T')[0];
        const state = get();
        if (state.lastGoalDate !== today) {
          set({ todayWordsLearned: count, lastGoalDate: today });
        } else {
          set({ todayWordsLearned: state.todayWordsLearned + count });
        }
      },
      
      updateStreak: () => {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const last = get().lastActive;
        
        // Check daily words reset on streak check
        const state = get();
        if (state.lastGoalDate !== today) {
          set({ todayWordsLearned: 0, lastGoalDate: today });
        }
        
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

