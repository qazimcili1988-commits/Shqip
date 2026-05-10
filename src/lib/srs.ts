/**
 * Spaced Repetition Logic (Leitner System simplified)
 */
export function calculateNextReview(currentStatus: number, success: boolean): number {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  
  if (!success) return now + (day * 0.5); // Review in 12 hours if failed
  
  const intervals = [1 * day, 3 * day, 7 * day, 14 * day, 30 * day];
  const nextInterval = intervals[Math.min(currentStatus, intervals.length - 1)];
  
  return now + nextInterval;
}
