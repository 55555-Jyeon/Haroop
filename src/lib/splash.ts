const SEEN_KEY = 'haroop:splash';

/** 탭마다 한 번만 보여 준다. '움직임 줄이기'를 켰거나 저장소를 못 쓰면 건너뛴다 */
export function shouldShowSplash() {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return sessionStorage.getItem(SEEN_KEY) === null;
  } catch {
    return false;
  }
}

export function markSplashSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // 저장하지 못하면 shouldShowSplash도 건너뛴다
  }
}
