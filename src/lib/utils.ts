import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

export function showToast(message: string, type: 'success' | 'error' | 'info' | 'quota' = 'info', title?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-toast', {
      detail: { message, type, title }
    }));
  }
}
