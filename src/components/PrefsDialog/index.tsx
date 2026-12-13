import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Wand2, X } from 'lucide-react';
import { DEFAULT_PREFS } from '../../lib/prefs';
import type { TripPrefs } from '../../types';
import { PrefsFields } from '../PrefsFields';
import styles from './style.module.scss';

interface PrefsDialogProps {
  open: boolean;
  onClose: () => void;
  /** withDraft면 AI 초안까지 만든다 */
  onDone: (prefs: TripPrefs, withDraft: boolean) => void;
}

/** 여행을 만들기 직전에 취향을 묻는다 */
export function PrefsDialog({ open, onClose, onDone }: PrefsDialogProps) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog}>
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>어떤 여행을 원하세요?</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              <X size={18} />
            </Dialog.Close>
          </div>
          <Dialog.Description className={styles.description}>
            나중에 [장소 담기]에서 바꿀 수 있어요. AI 초안을 만들면 고른 내용이 Google에 전달돼요(무료 등급).
          </Dialog.Description>
          <PrefsFields value={prefs} onChange={setPrefs} />
          <div className={styles.actions}>
            <button type="button" className={styles.secondary} onClick={() => onDone(prefs, false)}>
              장소는 직접 고를게요
            </button>
            <button type="button" className={styles.primary} onClick={() => onDone(prefs, true)}>
              <Wand2 size={16} /> AI 초안 만들기
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
