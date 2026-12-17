import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudType, UserType } from '../lib/cloud';
import { serialize, type SnapshotType } from '../lib/sync';
import type { Folder } from '../types';
import { useAccountStore } from './useAccountStore';
import { usePlaceStore } from './usePlaceStore';

const trip = (id: string): Folder => ({ id, name: id, country: '일본', places: [], itinerary: null });
const me: UserType = { uid: 'me', email: 'me@example.com' };
const initial = useAccountStore.getState();
const ids = () => usePlaceStore.getState().folders.map((f) => f.id);

/** 메모리에 저장하는 가짜 계정 서비스 */
function fakeCloud() {
  const saved: SnapshotType = {};
  let onUser: (user: UserType | null) => void = () => {};
  let onTrips: ((trips: SnapshotType) => void) | null = null;
  const cloud: CloudType = {
    onUser: (listener) => {
      onUser = listener;
      return () => {};
    },
    signIn: vi.fn(async () => onUser(me)),
    signOut: vi.fn(async () => onUser(null)),
    watchTrips: (_uid, listener) => {
      onTrips = listener;
      listener({ ...saved });
      return () => {
        onTrips = null;
      };
    },
    writeTrip: vi.fn(async (_uid, id, json) => {
      saved[id] = json;
    }),
    deleteTrip: vi.fn(async (_uid, id) => {
      delete saved[id];
    }),
    reauthenticate: vi.fn(async () => {}),
    deleteAllTrips: vi.fn(async () => {
      Object.keys(saved).forEach((id) => delete saved[id]);
    }),
    deleteUser: vi.fn(async () => onUser(null)),
  };
  return { cloud, saved, push: () => onTrips?.({ ...saved }), setUser: (u: UserType | null) => onUser(u) };
}

let fake: ReturnType<typeof fakeCloud>;
const settle = () => vi.advanceTimersByTimeAsync(2000);

beforeEach(async () => {
  vi.useFakeTimers();
  const memory = new Map<string, string>();
  const session = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  });
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => void session.set(k, v),
    removeItem: (k: string) => void session.delete(k),
  });
  usePlaceStore.setState({ folders: [] });
  useAccountStore.setState(initial, true);
  fake = fakeCloud();
  await useAccountStore.getState().init(async () => fake.cloud);
});
afterEach(() => {
  fake.setUser(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useAccountStore', () => {
  it('페이지를 이동해 로그인하고 돌아오면 환영 인사를 띄운다', async () => {
    await useAccountStore.getState().init(async () => ({ ...fake.cloud, finishRedirect: async () => true }));
    expect(useAccountStore.getState().welcome).toBe(true);
  });

  it('이동해 로그인한 것이 실패하면 원인을 알린다', async () => {
    const finishRedirect = async () => Promise.reject({ code: 'auth/network-request-failed' });
    await useAccountStore.getState().init(async () => ({ ...fake.cloud, finishRedirect }));
    await settle();
    expect(useAccountStore.getState().message).toContain('(auth/network-request-failed)');
  });

  it('직접 로그인하면 환영 인사를 띄우고, 닫으면 사라진다', async () => {
    await useAccountStore.getState().signIn();
    expect(useAccountStore.getState().welcome).toBe(true);
    useAccountStore.getState().dismissWelcome();
    expect(useAccountStore.getState().welcome).toBe(false);
  });

  it('로그인해 둔 계정이 다시 연결될 때는 인사하지 않는다', () => {
    fake.setUser(me);
    expect(useAccountStore.getState().status).toBe('signed-in');
    expect(useAccountStore.getState().welcome).toBe(false);
  });

  it('로그인 창을 닫으면 인사하지 않고, 나중에 다시 연결돼도 마찬가지다', async () => {
    vi.mocked(fake.cloud.signIn).mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' });
    await useAccountStore.getState().signIn();
    fake.setUser(me);
    expect(useAccountStore.getState().welcome).toBe(false);
  });

  it('로그인하지 못하면 휴대폰에서도 원인을 알 수 있게 오류 코드를 보여 준다', async () => {
    vi.mocked(fake.cloud.signIn).mockRejectedValueOnce({ code: 'auth/network-request-failed' });
    await useAccountStore.getState().signIn();
    expect(useAccountStore.getState().message).toContain('(auth/network-request-failed)');
  });

  it('허용되지 않은 주소에서 로그인하면 다시 시도하라고 하지 않고 원인을 알린다', async () => {
    vi.mocked(fake.cloud.signIn).mockRejectedValueOnce({ code: 'auth/unauthorized-domain' });
    await useAccountStore.getState().signIn();
    expect(useAccountStore.getState().message).toContain('auth/unauthorized-domain');
  });

  it('브라우저에 여행이 있으면 로그인할 때 옮길지 묻고, 옮기면 계정에 올린다', async () => {
    usePlaceStore.setState({ folders: [trip('guest')] });
    await useAccountStore.getState().signIn();
    expect(useAccountStore.getState().pendingCount).toBe(1);
    expect(fake.saved).toEqual({});

    useAccountStore.getState().answerMigrate(true);
    await settle();
    expect(Object.keys(fake.saved)).toEqual(['guest']);
  });

  it('옮기지 않으면 따로 두었다가 로그아웃하면 다시 보여 준다', async () => {
    usePlaceStore.setState({ folders: [trip('guest')] });
    fake.saved.cloud = serialize(trip('cloud'));
    await useAccountStore.getState().signIn();
    useAccountStore.getState().answerMigrate(false);
    expect(ids()).toEqual(['cloud']);

    await useAccountStore.getState().signOut();
    expect(ids()).toEqual(['guest']);
    expect(Object.keys(fake.saved)).toEqual(['cloud']);
  });

  it('로그인한 동안 바꾼 것은 계정에 저장하고, 로그아웃하면 브라우저에서 지운다', async () => {
    await useAccountStore.getState().signIn();
    usePlaceStore.setState({ folders: [trip('new')] });
    await settle();
    expect(fake.saved.new).toBe(serialize(trip('new')));
    expect(useAccountStore.getState().saving).toBe('saved');

    await useAccountStore.getState().signOut();
    expect(ids()).toEqual([]);
    expect(fake.saved.new).toBeDefined();
  });

  it('다른 기기의 변경을 받아 오고, 지운 여행은 계정에서도 지운다', async () => {
    await useAccountStore.getState().signIn();
    fake.saved.other = serialize(trip('other'));
    fake.push();
    expect(ids()).toEqual(['other']);

    usePlaceStore.getState().removeFolder('other');
    await settle();
    expect(fake.saved).toEqual({});
  });

  it('저장하지 못한 변경이 있으면 로그아웃하지 않는다', async () => {
    await useAccountStore.getState().signIn();
    vi.mocked(fake.cloud.writeTrip).mockRejectedValue(new Error('offline'));
    usePlaceStore.setState({ folders: [trip('new')] });

    await useAccountStore.getState().signOut();
    expect(fake.cloud.signOut).not.toHaveBeenCalled();
    expect(ids()).toEqual(['new']);
    expect(useAccountStore.getState().message).toContain('로그아웃하지 못했어요');
  });

  it('계정을 삭제하면 저장한 여행과 브라우저의 사본을 지운다', async () => {
    await useAccountStore.getState().signIn();
    usePlaceStore.setState({ folders: [trip('new')] });
    await settle();

    await useAccountStore.getState().deleteAccount();
    expect(fake.cloud.reauthenticate).toHaveBeenCalled();
    expect(fake.saved).toEqual({});
    expect(ids()).toEqual([]);
    expect(useAccountStore.getState().status).toBe('signed-out');
  });

  it('계정 삭제가 중간에 실패하면 여행을 잃지 않고 다시 저장한다', async () => {
    await useAccountStore.getState().signIn();
    usePlaceStore.setState({ folders: [trip('a'), trip('b')] });
    await settle();
    vi.mocked(fake.cloud.deleteAllTrips).mockImplementation(async () => {
      delete fake.saved.a;
      throw new Error('offline');
    });

    await useAccountStore.getState().deleteAccount();
    await settle();
    expect(ids()).toEqual(['a', 'b']);
    expect(Object.keys(fake.saved).sort()).toEqual(['a', 'b']);
    expect(useAccountStore.getState().status).toBe('signed-in');
  });

  it('서버의 목록을 받기 전에는 저장됨으로 보이지 않는다', async () => {
    fake.cloud.watchTrips = () => () => {};
    await useAccountStore.getState().signIn();
    expect(useAccountStore.getState().saving).toBe('saving');
  });
});

describe('카카오톡 안에서 로그인', () => {
  it('구글이 막으므로 로그인 창 대신 기본 브라우저를 연다', async () => {
    const location = { href: 'https://haroop.vercel.app/' };
    vi.stubGlobal('navigator', { userAgent: 'iPhone KAKAOTALK 10.8.5' });
    vi.stubGlobal('window', { location });
    await useAccountStore.getState().signIn();
    vi.unstubAllGlobals();
    expect(fake.cloud.signIn).not.toHaveBeenCalled();
    expect(location.href).toContain('kakaotalk://web/openExternal');
  });

  it('예전 값을 가진 기기가 서버 목록을 받기 전에 무언가를 저장해도, 다른 기기에서 넣은 항공 시각은 남는다', async () => {
    const empty = { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-12-19', endDate: '2026-12-25' };
    const stale = { ...trip('a'), trip: empty };
    // 이 브라우저는 예전에 여기까지 계정과 맞춰 뒀다
    localStorage.setItem('ftp-service:sync', JSON.stringify({ uid: 'me', base: { a: serialize(stale) } }));
    usePlaceStore.setState({ folders: [stale] });
    // 그 뒤 다른 기기에서 시각을 채웠다
    fake.saved.a = serialize({ ...stale, trip: { ...empty, arrivalTime: '14:35', departureTime: '17:05' } });
    let emit = () => {};
    const watch = fake.cloud.watchTrips;
    fake.cloud.watchTrips = (uid, listener, onError) => {
      emit = () => void watch(uid, listener, onError);
      return () => {};
    };

    fake.setUser(me);
    usePlaceStore.getState().setTransitMinutes('a', 'x>y', 12); // 화면을 열면 자동으로 채워지는 값
    emit();
    await settle();

    const saved = JSON.parse(fake.saved.a) as Folder;
    expect(saved.trip?.arrivalTime).toBe('14:35');
    expect(saved.trip?.departureTime).toBe('17:05');
    expect(saved.transitMinutes).toEqual({ 'x>y': 12 });
  });
});
