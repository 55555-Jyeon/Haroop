import type { Folder, ReviewType } from '../types';

/** 한 줄 평 글자 수. firestore.rules와 맞춘다 */
export const REVIEW_TEXT_LIMIT = 100;

/** 평가는 여행이 끝난 다음 날부터 쓴다. today는 YYYY-MM-DD */
export const canReview = (folder: Folder, today: string) => Boolean(folder.trip && folder.trip.endDate < today);

/** 카드에 보일 사진. 내 평가 사진이 먼저이고, 없으면 예전에 올린 best cut */
export const coverPhoto = (folder: Folder, review?: ReviewType) => review?.photo || folder.photo;
