import { lazy, type ComponentType } from 'react';
import { LoadFailed } from './components/LoadFailed';
import { loadPage } from './lib/loadPage';

// 첫 화면에 필요 없는 화면은 들어갈 때 내려받는다
const lazyPage = <P extends object>(load: () => Promise<ComponentType<P>>) =>
  lazy(() => loadPage<ComponentType<P>>(load, LoadFailed));

export const TripPage = lazyPage(() => import('./components/TripPage').then((m) => m.TripPage));
export const TripInfoPage = lazyPage(() => import('./components/TripInfoPage').then((m) => m.TripInfoPage));
export const MyTripsPage = lazyPage(() => import('./components/MyTripsPage').then((m) => m.MyTripsPage));
export const JoinPage = lazyPage(() => import('./components/JoinPage').then((m) => m.JoinPage));
