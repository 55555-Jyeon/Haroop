import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShareCloudType } from '../lib/cloud';
import type { SharedDocType } from '../lib/share';
import { serialize } from '../lib/sync';
import type { Folder, ReviewType } from '../types';
import { usePlaceStore } from './usePlaceStore';
import { useShareStore } from './useShareStore';

const me = { uid: 'me', email: 'me@example.com', name: '나' };
const mine: ReviewType = { rating: 5, text: '눈이 좋았다', photo: 'data:image/jpeg;base64,a' };
const trip = (id: string, patch: Partial<Folder> = {}): Folder => ({
  id,
  name: id,
  country: '일본',
  places: [],
  itinerary: null,
  ...patch,
});
const initial = useShareStore.getState();
const doc = (patch: Partial<SharedDocType> = {}): SharedDocType => ({
  id: 's1',
  data: serialize(trip('s1')),
  ownerUid: 'friend',
  members: ['friend', 'me'],
  names: { friend: '친구', me: '나' },
  lock: null,
  ...patch,
});

type ReviewListenerType = Parameters<ShareCloudType['watchReviews']>[1];

function fakeShare() {
  let listener: (docs: SharedDocType[]) => void = () => {};
  const reviewListeners = new Map<string, ReviewListenerType>();
  const stopped = vi.fn();
  const cloud: ShareCloudType = {
    watch: (_uid, next) => {
      listener = next;
      return () => {};
    },
    watchReviews: vi.fn((id: string, next: ReviewListenerType) => {
      reviewListeners.set(id, next);
      return () => stopped(id);
    }),
    writeReview: vi.fn(async () => {}),
    deleteReview: vi.fn(async () => {}),
    create: vi.fn(async () => {}),
    join: vi.fn(async () => {}),
    leave: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    agree: vi.fn(async () => {}),
    setProfile: vi.fn(async () => {}),
    acquire: vi.fn(async () => serialize(trip('s1'))),
    write: vi.fn(async () => {}),
    release: vi.fn(async () => {}),
  };
  return {
    cloud,
    stopped,
    emit: (...docs: SharedDocType[]) => listener(docs),
    emitReviews: (id: string, reviews: Record<string, ReviewType>) => reviewListeners.get(id)?.(reviews),
  };
}

let fake: ReturnType<typeof fakeShare>;
const store = () => useShareStore.getState();
const folderOf = (id: string) => usePlaceStore.getState().folders.find((f) => f.id === id);

beforeEach(() => {
  usePlaceStore.setState({ folders: [trip('own', { review: mine })], sharedIds: [], readOnlyIds: [] });
  useShareStore.setState(initial, true);
  fake = fakeShare();
  store().connect(fake.cloud, me);
  fake.emit(doc());
});
afterEach(() => store().disconnect());

describe('함께 짜는 여행의 평가', () => {
  it('참여 중인 여행의 평가를 한 번만 구독하고, 여행이 빠지면 그만둔다', () => {
    fake.emit(doc());
    expect(fake.cloud.watchReviews).toHaveBeenCalledTimes(1);
    fake.emitReviews('s1', { friend: mine });
    expect(store().reviews.s1).toEqual({ friend: mine });
    fake.emit();
    expect(fake.stopped).toHaveBeenCalledWith('s1');
    expect(store().reviews.s1).toBeUndefined();
  });

  it('수정 권한 없이 내 평가를 저장한다', async () => {
    expect(await store().saveReview('s1', mine)).toBe(true);
    expect(fake.cloud.writeReview).toHaveBeenCalledWith('s1', 'me', mine);
    expect(fake.cloud.acquire).not.toHaveBeenCalled();
  });

  it('저장에 실패하면 알려 준다', async () => {
    vi.mocked(fake.cloud.writeReview).mockRejectedValue(Object.assign(new Error(), { code: 'permission-denied' }));
    expect(await store().saveReview('s1', mine)).toBe(false);
    expect(store().message).toContain('permission-denied');
  });

  it('혼자 여행을 공유하면 평가는 평가 문서로 옮기고 여행 데이터에는 담지 않는다', async () => {
    const id = await store().share('own');
    expect(fake.cloud.writeReview).toHaveBeenCalledWith(id, 'me', mine);
    expect(vi.mocked(fake.cloud.create).mock.calls[0][1]).not.toContain('review');
    expect(folderOf(id!)?.review).toBeUndefined();
  });

  it('평가를 옮기지 못하면 공유를 취소해 평가를 지킨다', async () => {
    vi.mocked(fake.cloud.writeReview).mockRejectedValue(new Error('permission-denied'));
    expect(await store().share('own')).toBeNull();
    expect(fake.cloud.remove).toHaveBeenCalled();
    expect(folderOf('own')?.review).toEqual(mine);
    expect(store().message).not.toBeNull();
  });

  it('취소한 공유가 목록에 먼저 보였어도 화면에 남기지 않는다', async () => {
    vi.mocked(fake.cloud.writeReview).mockImplementation(async (id) => {
      fake.emit(doc(), doc({ id, ownerUid: 'me', data: serialize(trip(id)) }));
      throw new Error('permission-denied');
    });
    await store().share('own');
    const state = usePlaceStore.getState();
    expect(state.folders.map((f) => f.id).sort()).toEqual(['own', 's1']);
    expect(state.sharedIds).toEqual(['s1']);
  });

  it('공유를 그만하면 내 평가를 내 여행에 되돌린다', async () => {
    fake.emit(doc({ ownerUid: 'me' }));
    fake.emitReviews('s1', { me: mine, friend: { ...mine, rating: 1 } });
    await store().stopSharing('s1');
    expect(folderOf('s1')?.review).toEqual(mine);
  });

  it('나갈 때는 내 평가를 지우고 나간다', async () => {
    fake.emitReviews('s1', { me: mine });
    await store().remove('s1');
    expect(fake.cloud.deleteReview).toHaveBeenCalledWith('s1', 'me');
    expect(fake.cloud.leave).toHaveBeenCalledWith('s1', 'me');
  });
});
