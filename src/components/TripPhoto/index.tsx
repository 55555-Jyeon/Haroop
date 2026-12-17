import { useState, type ChangeEvent } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { shrinkPhoto } from '../../lib/photo';
import { toDateString } from '../../lib/trip';
import { useCanEdit, usePlaceStore } from '../../store/usePlaceStore';
import type { Folder } from '../../types';
import styles from './style.module.scss';

/** 이번 여행의 best cut. 여행이 시작된 뒤부터 올릴 수 있다 */
export function TripPhoto({ folder }: { folder: Folder }) {
  const canEdit = useCanEdit(folder.id);
  const setPhoto = usePlaceStore((s) => s.setPhoto);
  const [error, setError] = useState<string | null>(null);
  const started = Boolean(folder.trip && folder.trip.startDate <= toDateString(new Date()));

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    try {
      setPhoto(folder.id, await shrinkPhoto(file));
    } catch {
      setError('사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
    }
  };

  if (!folder.photo && !(canEdit && started)) return null;

  return (
    <div className={styles.wrap}>
      {folder.photo && <img src={folder.photo} alt={`${folder.name}의 best cut`} />}
      {canEdit && (
        <div className={styles.actions}>
          <label className={styles.button}>
            <ImagePlus size={15} /> {folder.photo ? '사진 바꾸기' : '이번 여행의 best cut 올리기'}
            <input type="file" accept="image/*" onChange={pick} />
          </label>
          {folder.photo && (
            <button type="button" className={styles.button} onClick={() => setPhoto(folder.id, null)}>
              <Trash2 size={15} /> 빼기
            </button>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
