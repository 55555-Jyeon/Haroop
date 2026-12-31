import { describe, expect, it } from 'vitest';
import type { Folder } from '../types';
import { canReview, coverPhoto, pendingReviews } from './review';

const folder = (patch: Partial<Folder> = {}): Folder => ({
  id: 't',
  name: '삿포로',
  country: '일본',
  places: [],
  itinerary: null,
  trip: { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-12-19', endDate: '2026-12-25' },
  ...patch,
});

describe('canReview', () => {
  it('여행 종료일 다음 날부터 쓸 수 있다', () => {
    expect(canReview(folder(), '2026-12-25')).toBe(false);
    expect(canReview(folder(), '2026-12-26')).toBe(true);
  });

  it('날짜가 없는 여행은 쓸 수 없다', () => {
    expect(canReview(folder({ trip: undefined }), '2026-12-26')).toBe(false);
  });
});

describe('coverPhoto', () => {
  const review = { rating: 5, text: '', photo: 'mine' };

  it('내 평가 사진이 먼저이고, 없으면 기존 best cut을 쓴다', () => {
    expect(coverPhoto(folder({ photo: 'best' }), review)).toBe('mine');
    expect(coverPhoto(folder({ photo: 'best' }), { ...review, photo: '' })).toBe('best');
    expect(coverPhoto(folder({ photo: 'best' }))).toBe('best');
    expect(coverPhoto(folder())).toBeUndefined();
  });
});

describe('pendingReviews', () => {
  const ended = (id: string, endDate: string) =>
    folder({ id, trip: { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-01-01', endDate } });
  const folders = [ended('old', '2026-03-01'), ended('new', '2026-12-25'), ended('later', '2027-01-03')];
  const ids = (rated: (id: string) => boolean | undefined) =>
    pendingReviews(folders, '2026-12-31', (f) => rated(f.id)).map((f) => f.id);

  it('끝났는데 평가하지 않은 여행을 최근에 끝난 순으로 모은다', () => {
    expect(ids(() => false)).toEqual(['new', 'old']);
  });

  it('평가한 여행과, 평가를 아직 못 받아 온 여행은 뺀다', () => {
    expect(ids((id) => id === 'new')).toEqual(['old']);
    expect(ids((id) => (id === 'new' ? undefined : false))).toEqual(['old']);
  });
});
