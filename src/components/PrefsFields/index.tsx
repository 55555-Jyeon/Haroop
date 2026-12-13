import clsx from 'clsx';
import { COMPANIONS, INTERESTS, PACES, PER_DAY_OPTIONS } from '../../lib/prefs';
import type { TripPrefs } from '../../types';
import styles from './style.module.scss';

interface PrefsFieldsProps {
  value: TripPrefs;
  onChange: (value: TripPrefs) => void;
}

/** 여행 취향 질문 */
export function PrefsFields({ value, onChange }: PrefsFieldsProps) {
  const set = (patch: Partial<TripPrefs>) => onChange({ ...value, ...patch });

  const chip = (label: string, pressed: boolean, onClick: () => void, hint?: string) => (
    <button key={label} type="button" aria-pressed={pressed} className={clsx(styles.chip, { [styles.on]: pressed })} onClick={onClick}>
      {label}
      {hint && <small>{hint}</small>}
    </button>
  );

  const toggleInterest = (interest: string) =>
    set({
      interests: value.interests.includes(interest)
        ? value.interests.filter((v) => v !== interest)
        : [...value.interests, interest],
    });

  return (
    <div className={styles.fields}>
      <fieldset>
        <legend>여행 속도</legend>
        {PACES.map((p) => chip(p.label, value.pace === p.value, () => set({ pace: p.value, perDay: p.perDay }), p.hint))}
      </fieldset>
      <fieldset>
        <legend>하루에 둘러볼 곳 (식사 빼고)</legend>
        {PER_DAY_OPTIONS.map((n) => chip(`${n}곳`, value.perDay === n, () => set({ perDay: n })))}
      </fieldset>
      <fieldset>
        <legend>아침 식사도 일정에 넣을까요? (점심·저녁은 늘 넣어요)</legend>
        {chip('넣을게요', value.breakfast, () => set({ breakfast: true }))}
        {chip('괜찮아요', !value.breakfast, () => set({ breakfast: false }))}
      </fieldset>
      <fieldset>
        <legend>관심 있는 것 (여러 개)</legend>
        {INTERESTS.map((i) => chip(i, value.interests.includes(i), () => toggleInterest(i)))}
      </fieldset>
      <fieldset>
        <legend>누구와 가나요?</legend>
        {COMPANIONS.map((c) =>
          chip(c, value.companion === c, () => set({ companion: value.companion === c ? undefined : c })),
        )}
      </fieldset>
    </div>
  );
}
