import type { StateStorage } from 'zustand/middleware';

/** 이 브라우저가 어느 계정과 맞춰져 있는지. 이 값이 있으면 로그인한 상태의 저장이다 */
export const SYNC_KEY = 'ftp-service:sync';
export const PLACES_KEY = 'ftp-service:places';
/** 임시 사용으로 바꾸기 전에 브라우저에 남아 있던 여행 */
export const BACKUP_KEY = 'ftp-service:places:backup';

const hasAccount = () => localStorage.getItem(SYNC_KEY) !== null;

/**
 * 로그인하면 브라우저에 저장해 두고(localStorage), 로그인하지 않으면 탭을 닫을 때까지만 둔다(sessionStorage).
 * 예전에 로그인 없이 저장한 여행은 처음 한 번 이 탭으로 가져오고 사본을 남긴다.
 */
export const placeStorage: StateStorage = {
  getItem: (name) => {
    if (hasAccount()) return localStorage.getItem(name);
    const saved = localStorage.getItem(name);
    if (saved !== null) {
      sessionStorage.setItem(name, saved);
      localStorage.setItem(BACKUP_KEY, saved);
      localStorage.removeItem(name);
    }
    return sessionStorage.getItem(name);
  },
  setItem: (name, value) => {
    if (hasAccount()) {
      localStorage.setItem(name, value);
      sessionStorage.removeItem(name);
    } else sessionStorage.setItem(name, value);
  },
  removeItem: (name) => {
    localStorage.removeItem(name);
    sessionStorage.removeItem(name);
  },
};
