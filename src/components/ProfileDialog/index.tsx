import { useState, type ChangeEvent, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CircleUserRound, ImagePlus } from 'lucide-react';
import { shrinkPhoto } from '../../lib/photo';
import { useProfileStore } from '../../store/useProfileStore';
import styles from './style.module.scss';

/** 보안 규칙의 사진 크기 상한보다 작게 */
const PHOTO_LIMIT = 24_000;

/** 함께 가는 사람에게 보이는 닉네임과 사진 */
export function ProfileDialog({ fallbackName, onClose }: { fallbackName: string; onClose: () => void }) {
  const saved = useProfileStore((s) => s.profile);
  const save = useProfileStore((s) => s.save);
  const [name, setName] = useState(saved?.name ?? fallbackName);
  const [photo, setPhoto] = useState(saved?.photo ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    try {
      setPhoto(await shrinkPhoto(file, 192, PHOTO_LIMIT));
    } catch {
      setError('사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const problem = await save({ name: name.trim(), photo });
    setSaving(false);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
          <Dialog.Title className={styles.title}>프로필 바꾸기</Dialog.Title>
          <form onSubmit={submit}>
            <div className={styles.photoRow}>
              {photo ? <img src={photo} alt="내 프로필 사진" /> : <CircleUserRound size={64} />}
              <label className={styles.button}>
                <ImagePlus size={15} /> 사진 고르기
                <input type="file" accept="image/*" onChange={pick} />
              </label>
              {photo && (
                <button type="button" className={styles.button} onClick={() => setPhoto('')}>
                  사진 빼기
                </button>
              )}
            </div>
            <label className={styles.name}>
              닉네임
              <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
            </label>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.actions}>
              <button type="button" className={styles.button} onClick={onClose}>
                취소
              </button>
              <button type="submit" className={styles.primary} disabled={!name.trim() || saving}>
                {saving ? '저장 중' : '저장'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
