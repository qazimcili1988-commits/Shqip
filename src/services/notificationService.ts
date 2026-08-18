import { db } from '../lib/db';
import { useAppStore } from '../store/useAppStore';
import { showToast } from '../lib/utils';

export interface NotificationStatus {
  isSupported: boolean;
  permission: NotificationPermission | 'unsupported';
  isEnabled: boolean;
  notificationTime: string;
}

/**
 * Checks browser support and permission for local & Web Push notifications
 */
export function getNotificationStatus(): NotificationStatus {
  const isSupported = typeof window !== 'undefined' && 'Notification' in window;
  const permission: NotificationPermission | 'unsupported' = isSupported 
    ? Notification.permission 
    : 'unsupported';
  const { notificationsEnabled, notificationTime } = useAppStore.getState();

  return {
    isSupported,
    permission,
    isEnabled: notificationsEnabled && permission === 'granted',
    notificationTime: notificationTime || '20:00'
  };
}

/**
 * Requests Notification permission from the browser/OS
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    showToast("Shfletuesi juaj nuk mbështet njoftimet.", "error", "Njoftimet");
    return false;
  }

  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      useAppStore.getState().setNotificationsEnabled(true);
      showToast("Njoftimet e përsëritjes u aktivizuan me sukses!", "success", "Njoftime Ditore");
      
      // Send a welcoming confirmation notification
      await sendDueReviewNotification(true);
      return true;
    } else if (perm === 'denied') {
      useAppStore.getState().setNotificationsEnabled(false);
      showToast("Njoftimet janë të bllokuara në cilësimet e shfletuesit tuaj.", "info", "Njoftimet");
      return false;
    }
    return false;
  } catch (error) {
    console.error('[NotificationService] Error requesting permission:', error);
    return false;
  }
}

/**
 * Fetches count of words currently due for Spaced Repetition review
 */
export async function getDueWordsForReview(): Promise<{ count: number; words: { en: string; sq: string }[] }> {
  try {
    const now = Date.now();
    const dueList = await db.words.where('next_review').belowOrEqual(now).toArray();
    return {
      count: dueList.length,
      words: dueList.slice(0, 3).map(w => ({ en: w.english, sq: w.albanian }))
    };
  } catch (error) {
    console.error('[NotificationService] Error fetching due words:', error);
    return { count: 0, words: [] };
  }
}

/**
 * Triggers the intelligent dynamic SRS notification
 */
export async function sendDueReviewNotification(isTest: boolean = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const { count, words } = await getDueWordsForReview();
  const streak = useAppStore.getState().streak || 1;

  let title = '';
  let body = '';

  if (count > 0) {
    title = `🧠 ${count} fjalë po presin për përsëritje sot!`;
    const samples = words.map(w => `${w.sq} (${w.en})`).join(', ');
    body = samples 
      ? `Përsëritini tani që të mos i harroni: ${samples}...` 
      : `Përsëritini tani që të mos i harroni sipas algoritmit të kujtesës (SRS)!`;
  } else {
    title = `🌟 Shqip Mira - Kujtesë Ditore`;
    body = `Ju nuk keni fjalë të prapambetura! Mbani të gjallë serinë tuaj prej ${streak} ditësh duke eksploruar fjalë të reja.`;
  }

  if (isTest) {
    title = `🧪 Test: ` + title;
  }

  // Attempt to show system/OS notification
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      // Check if service worker is active for rich notifications
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: 'srs-review-reminder',
            data: { url: '/' }
          });
          return true;
        }
      }

      // Fallback to standard Window Notification
      new Notification(title, {
        body,
        icon: '/icon-192.png',
        tag: 'srs-review-reminder'
      });
      return true;
    } catch (e) {
      console.warn('[NotificationService] Notification API call failed:', e);
    }
  }

  // In-app fallback banner toast
  showToast(body, 'info', title);
  return false;
}

/**
 * Background Daemon that periodically checks if it's study time
 */
let daemonTimer: NodeJS.Timeout | null = null;

export function initNotificationDaemon() {
  if (typeof window === 'undefined') return;

  if (daemonTimer) {
    clearInterval(daemonTimer);
  }

  const checkSchedule = async () => {
    const { notificationsEnabled, notificationTime, lastNotificationSentDate } = useAppStore.getState();
    if (!notificationsEnabled) return;
    if (Notification.permission !== 'granted') return;

    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // Check if already sent today
    if (lastNotificationSentDate === today) return;

    // Compare hours and minutes
    const [targetHour, targetMinute] = (notificationTime || '20:00').split(':').map(Number);
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    if (currentHour === targetHour && Math.abs(currentMinute - targetMinute) <= 2) {
      console.log('[NotificationDaemon] Triggering scheduled SRS reminder for today...');
      await sendDueReviewNotification(false);
      useAppStore.getState().setLastNotificationSentDate(today);
    }
  };

  // Run check immediately, then every 60 seconds
  checkSchedule();
  daemonTimer = setInterval(checkSchedule, 60000);
}
