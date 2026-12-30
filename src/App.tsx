import { Suspense, useEffect } from 'react';
import clsx from 'clsx';
import { AccountMenu, AccountMessage, WelcomeToast } from './components/Account';
import { HomePage } from './components/HomePage';
import { Loading } from './components/Loading';
import { JoinPage, MyTripsPage, TripInfoPage, TripPage } from './pages';
import { HOME_HASH, useRoute } from './lib/route';
import { useAccountStore } from './store/useAccountStore';
import { useDraftStore } from './store/useDraftStore';
import { useShareStore } from './store/useShareStore';
import styles from './App.module.scss';
import { Logo } from './components/Logo';
import { ThemeToggle } from './components/ThemeToggle';
import { Splash } from './components/Splash';

export default function App() {
  const route = useRoute();
  const tripId = route.name === 'trip' ? route.id : null;
  // 내 여행 목록은 저장되는 계정이 있을 때만 있다
  const hasTripList = useAccountStore((s) => s.status === 'signed-in' || s.status === 'loading');
  const cancelExcept = useDraftStore((s) => s.cancelExcept);

  useEffect(
    function cancelDraftOfOtherTrips() {
      cancelExcept(tripId);
    },
    [tripId, cancelExcept],
  );

  useEffect(
    function finishEditingOtherTrips() {
      useShareStore.getState().releaseExcept(tripId);
    },
    [tripId],
  );

  useEffect(function watchActivityAndClose() {
    const { touch, release } = useShareStore.getState();
    const leave = () => void release();
    const activity = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    activity.forEach((type) => window.addEventListener(type, touch, { passive: true }));
    window.addEventListener('pagehide', leave);
    return () => {
      activity.forEach((type) => window.removeEventListener(type, touch));
      window.removeEventListener('pagehide', leave);
    };
  }, []);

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
          {route.name === 'trip' ? (
            route.view === 'info' ? (
              <TripInfoPage key={route.id} id={route.id} />
            ) : (
              <TripPage key={route.id} id={route.id} />
            )
          ) : route.name === 'join' ? (
            <JoinPage key={route.id} id={route.id} />
          ) : route.name === 'trips' && hasTripList ? (
            <MyTripsPage />
          ) : (
            <HomePage />
          )}
        </Suspense>
      </main>
    </div>
  );
}
