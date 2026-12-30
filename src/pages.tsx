import { lazy, useState, type ComponentType } from 'react';
import { LoadFailed } from './components/LoadFailed';
import { preloadable } from './lib/loadPage';

// 첫 화면에 필요 없는 화면은 따로 내려받는다
function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  const source = preloadable<ComponentType<P>>(load, LoadFailed);
  const Waiting = lazy(source.load) as unknown as ComponentType<P>;

  function Page(props: P) {
    // 받아 둔 화면은 로딩 표시 없이 바로 그린다. 그리는 도중에 바꾸면 화면이 새로 만들어지므로 처음 고른 것을 쓴다
    const [Shown] = useState(() => source.ready() ?? Waiting);
    return <Shown {...props} />;
  }
  return Object.assign(Page, { preload: source.load });
}

export const TripPage = lazyPage(() => import('./components/TripPage').then((m) => m.TripPage));
export const TripInfoPage = lazyPage(() => import('./components/TripInfoPage').then((m) => m.TripInfoPage));
export const MyTripsPage = lazyPage(() => import('./components/MyTripsPage').then((m) => m.MyTripsPage));
export const JoinPage = lazyPage(() => import('./components/JoinPage').then((m) => m.JoinPage));

/** 스플래시가 보이는 동안 나머지 화면을 미리 받아 둔다 */
export function preloadPages() {
  [TripPage, TripInfoPage, MyTripsPage, JoinPage].forEach((page) => void page.preload());
}
