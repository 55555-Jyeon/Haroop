import type { Folder, ReviewType } from '../types';

/** 한 줄 평 글자 수. firestore.rules와 맞춘다 */
export const REVIEW_TEXT_LIMIT = 100;

/** 평가는 여행이 끝난 다음 날부터 쓴다. today는 YYYY-MM-DD */
export const canReview = (folder: Folder, today: string) => Boolean(folder.trip && folder.trip.endDate < today);

/** 카드에 보일 사진. 내 평가 사진이 먼저이고, 없으면 예전에 올린 best cut */
export const coverPhoto = (folder: Folder, review?: ReviewType) => review?.photo || folder.photo;

/** 평가를 기다리는 여행. rated가 undefined면 아직 평가를 못 받아 온 것이라 묻지 않는다 */
export const pendingReviews = (folders: Folder[], today: string, rated: (folder: Folder) => boolean | undefined) =>
  folders
    .filter((folder) => canReview(folder, today) && rated(folder) === false)
    .sort((a, b) => b.trip!.endDate.localeCompare(a.trip!.endDate));
