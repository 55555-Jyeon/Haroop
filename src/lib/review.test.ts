import { describe, expect, it } from 'vitest';
import type { Folder } from '../types';
import { canReview, coverPhoto } from './review';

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
