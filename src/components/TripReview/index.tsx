import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { canReview } from '../../lib/review';
import { toDateString } from '../../lib/trip';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import type { Folder, ReviewType } from '../../types';
import { ReviewCard } from './ReviewCard';
import { ReviewForm } from './ReviewForm';
import styles from './style.module.scss';

const EMPTY: ReviewType = { rating: 0, text: '', photo: '' };

/** 끝난 여행의 평가. 수정 권한 없이 각자 자기 것을 쓴다 */
export function TripReview({ folder }: { folder: Folder }) {
  const shared = usePlaceStore((s) => s.sharedIds.includes(folder.id));
  const setReview = usePlaceStore((s) => s.setReview);
  const { me, trips, reviews, reviewErrors, saveReview, removeReview } = useShareStore();
  const [draft, setDraft] = useState<ReviewType | null>(null);

  const all = reviews[folder.id];
  const mine = shared ? all?.[me?.uid ?? ''] : folder.review;
  const past = canReview(folder, toDateString(new Date()));
  // 예전에 올린 best cut은 내 평가 사진이 없을 때 계속 보인다
  const bestCut = folder.photo && !mine?.photo && (
    <img className={styles.bestCut} src={folder.photo} alt={`${folder.name}의 best cut`} />
  );

  if (!past) return bestCut || null;

  const loadError = shared ? reviewErrors[folder.id] : undefined;
  const loading = shared && !all && !loadError;
  const trip = trips[folder.id];
  const others = shared
    ? (trip?.members ?? []).filter((uid) => uid !== me?.uid && all?.[uid]).map((uid) => [uid, all[uid]] as const)
    : [];

  const save = async (review: ReviewType) => {
    if (!shared) setReview(folder.id, review);
    else if (!(await saveReview(folder.id, review))) return;
    setDraft(null);
  };

  const remove = () => {
    if (!window.confirm('내 평가를 지울까요? 사진도 함께 지워져요.')) return;
    if (shared) void removeReview(folder.id);
    else setReview(folder.id, null);
  };

  return (
    <section className={styles.wrap} aria-label="여행 평가">
      {bestCut}
      {loadError && <p role="alert">{loadError}</p>}
      {loading && <p role="status">평가를 불러오는 중이에요.</p>}
      {draft && <ReviewForm initial={draft} onSave={save} onCancel={() => setDraft(null)} />}
      {!draft && mine && (
        <ReviewCard name="내 평가" review={mine}>
          <button type="button" className={styles.button} onClick={() => setDraft(mine)}>
            <Pencil size={15} /> 고치기
          </button>
          <button type="button" className={styles.button} onClick={remove}>
            <Trash2 size={15} /> 지우기
          </button>
        </ReviewCard>
      )}
      {!draft && !mine && !loading && !loadError && (
        <button type="button" className={styles.button} onClick={() => setDraft(EMPTY)}>
          <Pencil size={15} /> 이번 여행 평가 남기기
        </button>
      )}
      {others.map(([uid, review]) => (
        <ReviewCard key={uid} name={trip.names[uid] ?? '함께 간 사람'} review={review} />
      ))}
    </section>
  );
}
