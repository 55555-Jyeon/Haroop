import type { RouteType } from '../../lib/route';
import { JoinPage, MyTripsPage, TripInfoPage, TripPage } from '../../pages';
import { HomePage } from '../HomePage';

interface CurrentPageProps {
  route: RouteType;
  /** 내 여행 목록은 저장되는 계정이 있을 때만 있다 */
  hasTripList: boolean;
}

/** 주소에 맞는 화면. 여행이 바뀌면 key로 화면을 새로 만든다 */
export function CurrentPage({ route, hasTripList }: CurrentPageProps) {
  if (route.name === 'trip') {
    const Page = route.view === 'info' ? TripInfoPage : TripPage;
    return <Page key={route.id} id={route.id} />;
  }
  if (route.name === 'join') return <JoinPage key={route.id} id={route.id} />;
  if (route.name === 'trips' && hasTripList) return <MyTripsPage />;
  return <HomePage />;
}
