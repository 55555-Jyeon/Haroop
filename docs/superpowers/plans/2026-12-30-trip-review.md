# Trip Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 끝난 여행에 각자 별점·한 줄 평·사진을 남기고, 내 사진을 여행 카드에 보여 준다.

**Architecture:** 혼자 여행은 `folder.review`, 함께 짠 여행은 `shared/{tripId}/reviews/{uid}`. `useShareStore`가 참여 중인 여행의 평가를 구독한다. 화면은 `TripReview`가 `TripPhoto`를 대신한다.

**Spec:** `docs/superpowers/specs/2026-12-30-trip-review-design.md`

## Global Constraints
- `rating` 1~5 정수(필수), `text` 100자 이하, `photo` data URL 140,000자 이하.
- 평가는 `tripStage`의 `past`(종료일 < 오늘)부터.
- 새 코드의 주석과 화면 문구는 한글.

## Review Focus
- 규칙을 게시하기 전: 평가가 있는 혼자 여행을 공유하면 평가를 잃지 않아야 한다 (공유를 취소하고 안내).
- 공유 여행 데이터(`shared/{id}.data`)에 `review`가 섞이지 않는다.
- 평가 구독이 실패해도 여행 목록과 편집은 그대로 동작한다.

---

### Task 1: 모델과 순수 함수
**Files:** Create `src/lib/review.ts`, `src/lib/review.test.ts`; Modify `src/types.ts`, `src/store/usePlaceStore.ts`
**Produces:** `ReviewType { rating: number; text: string; photo: string }`, `REVIEW_TEXT_LIMIT = 100`, `canReview(folder, today: string): boolean`, `coverPhoto(folder, review?): string | undefined`, `setReview(folderId, review | null)`
- [ ] 실패하는 테스트: 종료일 당일 false / 다음 날 true / 날짜 없음 false, 내 사진 → best cut → 없음
- [ ] 구현, `npx vitest run src/lib/review.test.ts`

### Task 2: 공유 저장소의 평가와 상태 전환
**Files:** Modify `src/lib/cloud.ts`(인터페이스), `src/store/useShareStore.ts`; Create `src/store/shareReview.test.ts`
**Produces:** `ShareCloudType.watchReviews(id, listener, onError)`, `writeReview(id, uid, review)`, `deleteReview(id, uid)`; store `reviews`, `reviewErrors`, `saveReview(id, review): Promise<boolean>`, `removeReview(id)`
- [ ] 실패하는 테스트: 구독과 해제, 저장, 공유 시 이동, 이동 실패 시 공유 취소, 공유 그만하기 시 되돌리기, 나가기 시 삭제
- [ ] 구현, 테스트 통과

### Task 3: Firestore 연결과 규칙
**Files:** Modify `src/lib/cloud.ts`, `firestore.rules`
- [ ] `remove`는 평가 문서를 먼저 지운다 (`permission-denied`면 건너뜀)
- [ ] 규칙 `match /reviews/{uid}`: 참여자 읽기, 본인 쓰기, 본인·만든 사람 삭제

### Task 4: 화면
**Files:** Create `src/components/TripReview/`; Delete `src/components/TripPhoto/`; Modify `TripPage`, `TripCard`
- [ ] 평가 칸(내 평가, 함께 간 사람의 평가, 기존 best cut), 카드 사진
- [ ] `npx vitest run`, `npm run lint`, `npm run build`, 로컬 화면 확인
- [ ] README·기획 문서 갱신, 커밋·푸시, 배포 확인
