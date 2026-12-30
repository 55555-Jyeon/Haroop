import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Star, Trash2 } from 'lucide-react';
import { shrinkPhoto } from '../../lib/photo';
import { REVIEW_TEXT_LIMIT } from '../../lib/review';
import type { ReviewType } from '../../types';
import styles from './style.module.scss';

interface ReviewFormProps {
  initial: ReviewType;
  onSave: (review: ReviewType) => Promise<void>;
  onCancel: () => void;
}

/** 별점, 한 줄 평, 사진 한 장 */
export function ReviewForm({ initial, onSave, onCancel }: ReviewFormProps) {
  const [review, setReview] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const photo = await shrinkPhoto(file);
      setReview((current) => ({ ...current, photo }));
    } catch {
      setError('사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    await onSave({ ...review, text: review.text.trim() });
    setSaving(false);
  };

  return (
    <form className={styles.card} onSubmit={submit}>
      <div className={styles.rating} role="group" aria-label="별점">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`별점 ${n}점`}
            aria-pressed={review.rating === n}
            onClick={() => setReview({ ...review, rating: n })}
          >
            <Star size={26} fill={n <= review.rating ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
      <input
        className={styles.text}
        aria-label="한 줄 평"
        placeholder="한 줄 평 (선택)"
        maxLength={REVIEW_TEXT_LIMIT}
        value={review.text}
        onChange={(event) => setReview({ ...review, text: event.target.value })}
      />
      {review.photo && <img src={review.photo} alt="고른 사진" />}
      <div className={styles.actions}>
        <label className={styles.button}>
          <ImagePlus size={15} /> {review.photo ? '사진 바꾸기' : '사진 올리기'}
          <input type="file" accept="image/*" onChange={pick} />
        </label>
        {review.photo && (
          <button type="button" className={styles.button} onClick={() => setReview({ ...review, photo: '' })}>
            <Trash2 size={15} /> 사진 빼기
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={onCancel}>
          취소
        </button>
        <button type="submit" className={styles.primary} disabled={!review.rating || saving}>
          저장
        </button>
      </div>
    </form>
  );
}
