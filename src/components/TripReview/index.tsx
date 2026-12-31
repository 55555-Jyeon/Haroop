import { useState } from 'react';
import clsx from 'clsx';
import { Pencil, Trash2 } from 'lucide-react';
import { canReview } from '../../lib/review';
import { toDateString } from '../../lib/trip';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import type { Folder, ReviewType } from '../../types';
import { ReviewCard } from './ReviewCard';
import { ReviewForm } from '../ReviewForm';
import styles from './style.module.scss';

const EMPTY: ReviewType = { rating: 0, text: '', photo: '' };

/**
 * 끝난 여행의 평가. 수정 권한 없이 각자 자기 것을 쓴다.
 * inDialog면 창 안에 그리고, 아직 평가하지 않았으면 여기서도 남길 수 있게 한다
 */
export function TripReview({ folder, inDialog }: { folder: Folder; inDialog?: boolean }) {
  const shared = usePlaceStore((s) => s.sharedIds.includes(folder.id));
  const setReview = usePlaceStore((s) => s.setReview);
  const { me, trips, reviews, reviewErrors, message, saveReview, removeReview } = useShareStore();
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<ReviewType | null>(null);

  const all = reviews[folder.id];
  const mine = shared ? all?.[me?.uid ?? ''] : folder.review;

  if (!canReview(folder, toDateString(new Date()))) return null;

  const loadError = shared ? reviewErrors[folder.id] : undefined;
  const trip = trips[folder.id];
  const others = shared
    ? (trip?.members ?? []).filter((uid) => uid !== me?.uid && all?.[uid]).map((uid) => [uid, all[uid]] as const)
    : [];

  const canAdd = inDialog && !mine && (!shared || Boolean(all));
  // 카드 아래에서는 묻지 않는다. 아직 평가하지 않은 여행은 '여행 어떠셨어요?'에 있다
  if (!canAdd && !mine && !others.length && !loadError) return null;

  const save = async (review: ReviewType) => {
    setFailed(false);
    if (!shared) setReview(folder.id, review);
    else if (!(await saveReview(folder.id, review))) return setFailed(true);
    setDraft(null);
  };

  const remove = () => {
    if (!window.confirm('내 평가를 지울까요? 사진도 함께 지워져요.')) return;
    if (shared) void removeReview(folder.id);
    else setReview(folder.id, null);
  };

  return (
    <section className={clsx(styles.wrap, { [styles.flat]: inDialog })} aria-label="여행 평가">
      {loadError && <p role="alert">{loadError}</p>}
      {draft && <ReviewForm initial={draft} onSave={save} onCancel={() => setDraft(null)} />}
      {draft && failed && <p role="alert">{message}</p>}
      {!draft && canAdd && (
        <button type="button" className={styles.button} onClick={() => setDraft(EMPTY)}>
          <Pencil size={15} /> 평가 남기기
        </button>
      )}
      {!draft && mine && (
        // 내 사진은 바로 위 여행 카드에 대표 이미지로 보인다
        <ReviewCard name="내 평가" review={{ ...mine, photo: '' }}>
          <button type="button" className={styles.button} onClick={() => setDraft(mine)}>
            <Pencil size={15} /> 고치기
          </button>
          <button type="button" className={styles.button} onClick={remove}>
            <Trash2 size={15} /> 지우기
          </button>
        </ReviewCard>
      )}
      {others.map(([uid, review]) => (
        <ReviewCard key={uid} name={trip.names[uid] ?? '함께 간 사람'} review={review} />
      ))}
    </section>
  );
}
