import { describe, expect, it } from 'vitest';
import { parseRoute } from '../../lib/route';
import { JoinPage, MyTripsPage, TripInfoPage, TripPage } from '../../pages';
import { HomePage } from '../HomePage';
import { CurrentPage } from '.';

const page = (hash: string, hasTripList = true) => CurrentPage({ route: parseRoute(hash), hasTripList });

describe('CurrentPage', () => {
  it('여행 주소는 일정 화면과 예약 정보 화면을 고르고, 여행이 바뀌면 새로 만든다', () => {
    expect(page('#/trip/a')).toMatchObject({ type: TripPage, key: 'a', props: { id: 'a' } });
    expect(page('#/trip/a/info')).toMatchObject({ type: TripInfoPage, key: 'a', props: { id: 'a' } });
  });

  it('초대 주소는 참여 화면', () => {
    expect(page('#/join/b')).toMatchObject({ type: JoinPage, key: 'b', props: { id: 'b' } });
  });

  it('내 여행 목록은 저장되는 계정이 있을 때만 있다', () => {
    expect(page('#/trips').type).toBe(MyTripsPage);
    expect(page('#/trips', false).type).toBe(HomePage);
    expect(page('#/').type).toBe(HomePage);
  });
});
