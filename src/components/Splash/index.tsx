import { useEffect, useState, type AnimationEvent } from 'react';
import { markSplashSeen, shouldShowSplash } from '../../lib/splash';
import { LoopMark } from '../Logo';
import styles from './style.module.scss';

/** 처음 들어왔을 때 로고가 그려지는 화면. 누르면 바로 넘어간다 */
export function Splash() {
  const [open, setOpen] = useState(shouldShowSplash);

  useEffect(
    function rememberSplash() {
      if (open) markSplashSeen();
    },
    [open],
  );

  if (!open) return null;

  // 안쪽 로고의 애니메이션 끝은 무시하고, 화면이 다 사라졌을 때만 닫는다
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (event.target === event.currentTarget) setOpen(false);
  };

  return (
    <button
      type="button"
      className={styles.splash}
      aria-label="시작 화면 건너뛰기"
      onClick={() => setOpen(false)}
      onAnimationEnd={handleAnimationEnd}
    >
      <LoopMark className={styles.mark} animated />
      <span className={styles.name} aria-hidden="true">
        haroop
      </span>
    </button>
  );
}
