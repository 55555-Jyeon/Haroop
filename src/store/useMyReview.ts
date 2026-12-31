import type { Folder } from '../types';
import { usePlaceStore } from './usePlaceStore';
import { useShareStore } from './useShareStore';

/** 이 여행에 대한 내 평가. 함께 짠 여행은 평가 문서에, 혼자 간 여행은 여행 안에 있다 */
export function useMyReview(folder: Folder) {
  const shared = usePlaceStore((s) => s.sharedIds.includes(folder.id));
  const sharedReview = useShareStore((s) => s.reviews[folder.id]?.[s.me?.uid ?? '']);
  return shared ? sharedReview : folder.review;
}
