import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { pendingReviews } from '../../lib/review';
import { toDateString } from '../../lib/trip';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import type { ReviewType } from '../../types';
import { ReviewForm } from '../TripReview/ReviewForm';
import styles from './style.module.scss';

const EMPTY: ReviewType = { rating: 0, text: '', photo: '' };
/** 처음에 보여 주는 여행 수 */
const SHOWN = 3;

const dotted = (date: string) => date.slice(5).replace('-', '.');

/** 끝났는데 아직 평가하지 않은 여행을 모아 바로 평가하게 한다 */
export function PendingReviews() {
  const folders = usePlaceStore((s) => s.folders);
  const sharedIds = usePlaceStore((s) => s.sharedIds);
  const setReview = usePlaceStore((s) => s.setReview);
  const { me, reviews, message, saveReview } = useShareStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [failed, setFailed] = useState(false);

  const pending = pendingReviews(folders, toDateString(new Date()), (folder) => {
    if (!sharedIds.includes(folder.id)) return Boolean(folder.review);
    const loaded = reviews[folder.id];
    return loaded && Boolean(loaded[me?.uid ?? '']);
  });
  const open = folders.find((f) => f.id === openId);

  const close = () => {
    setOpenId(null);
    setFailed(false);
  };

  const save = async (review: ReviewType) => {
    if (!open) return;
    setFailed(false);
    if (!sharedIds.includes(open.id)) setReview(open.id, review);
    else if (!(await saveReview(open.id, review))) return setFailed(true);
    close();
  };

  if (!pending.length && !open) return null;

  return (
    <section className={styles.wrap} aria-labelledby="pending-reviews">
      <h2 id="pending-reviews">여행 어떠셨어요?</h2>
      <ul>
        {(all ? pending : pending.slice(0, SHOWN)).map((folder) => (
          <li key={folder.id}>
            <span className={styles.name}>
              {folder.name}
              <small>
                {dotted(folder.trip!.startDate)} ~ {dotted(folder.trip!.endDate)}
              </small>
            </span>
            <button
              type="button"
              className={styles.rate}
              aria-label={`${folder.name} 평가하기`}
              onClick={() => setOpenId(folder.id)}
            >
              평가하기
            </button>
          </li>
        ))}
      </ul>
      {!all && pending.length > SHOWN && (
        <button type="button" className={styles.more} onClick={() => setAll(true)}>
          더 보기 ({pending.length - SHOWN})
        </button>
      )}

      <Dialog.Root open={Boolean(open)} onOpenChange={(next) => !next && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          {/* 바깥을 잘못 눌러 쓰던 평가가 사라지지 않게 한다 */}
          <Dialog.Content
            className={styles.dialog}
            aria-describedby={undefined}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <div className={styles.head}>
              <Dialog.Title className={styles.title}>{open?.name} 어떠셨어요?</Dialog.Title>
              <Dialog.Close className={styles.close} aria-label="닫기">
                <X size={18} />
              </Dialog.Close>
            </div>
            <ReviewForm initial={EMPTY} onSave={save} onCancel={close} />
            {failed && <p role="alert">{message}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
