import { useEffect } from 'react';
import { useAccountStore } from '../../../store/useAccountStore';
import { useProfileStore } from '../../../store/useProfileStore';
import styles from './style.module.scss';

const WELCOME_MS = 3000;

/** 로그인한 직후 잠깐 뜨는 환영 인사 */
export function WelcomeToast() {
  const { user, welcome, dismissWelcome } = useAccountStore();
  const nickname = useProfileStore((s) => s.profile?.name);
  const name = welcome && user ? nickname || user.name || user.email.split('@')[0] : null;

  useEffect(
    function hideWelcomeLater() {
      if (!name) return;
      const timer = setTimeout(dismissWelcome, WELCOME_MS);
      return () => clearTimeout(timer);
    },
    [name, dismissWelcome],
  );

  // 화면 낭독기가 읽도록 빈 알림 영역을 항상 둔다
  return (
    <div className={styles.toastArea} role="status">
      {name && <p className={styles.toast}>{name}님, 어서 오세요</p>}
    </div>
  );
}
