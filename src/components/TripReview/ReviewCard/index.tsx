import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import type { ReviewType } from '../../../types';
import styles from './style.module.scss';

interface ReviewCardProps {
  name: string;
  review: ReviewType;
  /** 내 평가의 고치기·지우기 */
  children?: ReactNode;
}

/** 저장한 평가 하나 */
export function ReviewCard({ name, review, children }: ReviewCardProps) {
  return (
    <article className={styles.card}>
      {review.photo && <img src={review.photo} alt={`${name} 사진`} />}
      <div className={styles.head}>
        <strong>{name}</strong>
        <span className={styles.stars} role="img" aria-label={`별점 ${review.rating}점`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={15} fill={n <= review.rating ? 'currentColor' : 'none'} />
          ))}
        </span>
      </div>
      {review.text && <p>{review.text}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </article>
  );
}
