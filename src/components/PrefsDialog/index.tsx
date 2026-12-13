import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import alarmClock from '../../assets/icons/alarm_clock.png';
import camera from '../../assets/icons/camera.png';
import croissant from '../../assets/icons/croissant.png';
import luggage from '../../assets/icons/luggage.png';
import peopleHugging from '../../assets/icons/people_hugging.png';
import personWalking from '../../assets/icons/person_walking.png';
import roundPushpin from '../../assets/icons/round_pushpin.png';
import steamingBowl from '../../assets/icons/steaming_bowl.png';
import clsx from 'clsx';
import { ChevronLeft, Wand2, X } from 'lucide-react';
import { DEFAULT_PREFS, QUESTIONS } from '../../lib/prefs';
import type { TripPrefs } from '../../types';
import styles from './style.module.scss';

/** 질문마다 하나씩 크게 보여 주는 그림 */
const QUESTION_ICONS: Record<string, string> = {
  breakfast: croissant,
  startAt: alarmClock,
  pace: roundPushpin,
  interests: camera,
  food: steamingBowl,
  walk: personWalking,
  companion: peopleHugging,
};

interface PrefsDialogProps {
  open: boolean;
  /** 전에 고른 답 */
  initial?: TripPrefs;
  onClose: () => void;
  /** withDraft면 AI 초안까지 만든다 */
  onDone: (prefs: TripPrefs, withDraft: boolean) => void;
}

/** 일정을 짜기 직전에 취향을 한 문제씩 묻는다 */
export function PrefsDialog(props: PrefsDialogProps) {
  return (
    <Dialog.Root open={props.open} onOpenChange={(next) => !next && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
          {/* 열 때마다 첫 문제부터 */}
          <Quiz {...props} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Quiz({ initial, onDone }: PrefsDialogProps) {
  const [prefs, setPrefs] = useState(initial ?? DEFAULT_PREFS);
  const [step, setStep] = useState(0);
  const question = QUESTIONS[step];

  return (
    <>
      <div className={styles.head}>
        <span className={styles.progress}>
          {question ? `${step + 1} / ${QUESTIONS.length}` : '다 골랐어요'}
        </span>
        <Dialog.Close className={styles.close} aria-label="닫기">
          <X size={18} />
        </Dialog.Close>
      </div>
      <img
        className={styles.icon}
        src={question ? QUESTION_ICONS[question.id] : luggage}
        width={72}
        height={72}
        alt=""
      />
      <Dialog.Title className={styles.title}>{question?.title ?? '이 취향으로 짜 드릴까요?'}</Dialog.Title>

      {question ? (
        <div className={styles.options}>
          {question.options.map((option) => (
            <button
              key={option.label}
              type="button"
              className={clsx(styles.option, { [styles.picked]: question.picked(prefs, option.patch) })}
              onClick={() => {
                setPrefs({ ...prefs, ...option.patch });
                setStep(step + 1);
              }}
            >
              {option.label}
              {option.hint && <small>{option.hint}</small>}
            </button>
          ))}
        </div>
      ) : (
        <p className={styles.description}>
          AI 초안을 만들면 고른 내용이 Google에 전달돼요(무료 등급). 날짜별로는 일정의 [하루 설정]에서 바꿀 수 있어요.
        </p>
      )}

      <div className={styles.actions}>
        {step > 0 && (
          <button type="button" className={styles.back} onClick={() => setStep(step - 1)}>
            <ChevronLeft size={16} /> 이전
          </button>
        )}
        {question ? (
          <button type="button" className={styles.secondary} onClick={() => setStep(step + 1)}>
            건너뛰기
          </button>
        ) : (
          <>
            <button type="button" className={styles.secondary} onClick={() => onDone(prefs, false)}>
              장소는 직접 고를게요
            </button>
            <button type="button" className={styles.primary} onClick={() => onDone(prefs, true)}>
              <Wand2 size={16} /> AI 초안 만들기
            </button>
          </>
        )}
      </div>
    </>
  );
}
