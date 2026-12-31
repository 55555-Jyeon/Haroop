import { Suspense } from 'react';
import clsx from 'clsx';
import { AccountMenu, AccountMessage, WelcomeToast } from './components/Account';
import { CurrentPage } from './components/CurrentPage';
import { Loading } from './components/Loading';
import { HOME_HASH, useRoute } from './lib/route';
import { useTripSessionCleanup } from './lib/useTripSessionCleanup';
import { useAccountStore } from './store/useAccountStore';
import styles from './App.module.scss';
import { Logo } from './components/Logo';
import { ThemeToggle } from './components/ThemeToggle';
import { Splash } from './components/Splash';

export default function App() {
  const route = useRoute();
  const tripId = route.name === 'trip' ? route.id : null;
  const hasTripList = useAccountStore((s) => s.status === 'signed-in' || s.status === 'loading');
  useTripSessionCleanup(tripId);

  const isPlan = route.name === 'trip' && route.view === 'plan';

  return (
    // 계획 화면은 창 높이를 꽉 채우고 안에서 스크롤한다
    <div className={clsx({ [styles.fill]: isPlan })}>
      <Splash />
      <header className={styles.bar}>
        <a className={styles.logo} href={HOME_HASH}>
          <Logo />
        </a>
        <div className={styles.actions}>
          <ThemeToggle />
          <AccountMenu />
        </div>
      </header>
      <AccountMessage />
      <WelcomeToast />

      <main className={clsx(styles.page, { [styles.wide]: isPlan })}>
        <Suspense
          fallback={
            <div className={styles.pending}>
              <Loading label="화면을 불러오는 중" />
            </div>
          }
        >
          <CurrentPage route={route} hasTripList={hasTripList} />
        </Suspense>
      </main>
    </div>
  );
}
