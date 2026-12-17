import { useState, type FormEvent } from 'react';
import { Flag, Pencil, Trash2 } from 'lucide-react';
import { MEALS, SLOT_LABELS } from '../../lib/slots';
import { tourProblem } from '../../lib/tour';
import type { Place, TourType } from '../../types';
import { TimeInput } from '../TimeInput';
import styles from './TourCard.module.scss';

interface TourCardProps {
  tour: TourType | undefined;
  editing: boolean;
  /** 만나는 장소까지 길찾기의 출발지 */
  lodging?: Place | null;
  city: string;
  /** 비행기 시간과 겹치는 등 알려 줄 문제 */
  warning?: string | null;
  onChange: (tour: TourType | null) => void;
}

const EMPTY: TourType = { name: '', start: '', end: '', meals: [] };

const directionsTo = (meet: string, city: string, from?: Place | null) => {
  const destination = city && !meet.includes(city) ? `${meet} ${city}` : meet;
  if (!from) return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: destination })}`;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({
    api: '1',
    origin: `${from.lat},${from.lng}`,
    destination,
    travelmode: 'transit',
  })}`;
};

/** 그날의 일일 투어. 지도에 없는 상품도 직접 적어 넣는다 */
export function TourCard({ tour, editing, lodging, city, warning, onChange }: TourCardProps) {
  const [draft, setDraft] = useState<TourType | null>(null);

  if (draft && editing) {
    const problem = tourProblem(draft);
    const set = (patch: Partial<TourType>) => setDraft({ ...draft, ...patch });
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (problem) return;
      onChange({ ...draft, name: draft.name.trim() });
      setDraft(null);
    };
    return (
      <form className={styles.form} onSubmit={submit}>
        <label>
          <span>투어 이름</span>
          <input value={draft.name} maxLength={40} placeholder="예: 비에이·후라노 일일 투어" onChange={(e) => set({ name: e.target.value })} />
        </label>
        <div className={styles.times}>
          <div>
            <span>만나는 시각</span>
            <TimeInput label="만나는 시각" value={draft.start} onChange={(start) => set({ start })} />
          </div>
          <div>
            <span>끝나는 시각</span>
            <TimeInput label="끝나는 시각" value={draft.end} onChange={(end) => set({ end })} />
          </div>
        </div>
        <label>
          <span>만나는 장소 (선택)</span>
          <input value={draft.meet ?? ''} maxLength={60} placeholder="예: 삿포로역 북쪽 출구" onChange={(e) => set({ meet: e.target.value })} />
        </label>
        <label>
          <span>포함 사항·메모 (선택)</span>
          <textarea
            value={draft.note ?? ''}
            maxLength={300}
            rows={3}
            placeholder="예: 버스 이동, 입장권, 점심 포함"
            onChange={(e) => set({ note: e.target.value })}
          />
        </label>
        <fieldset className={styles.meals}>
          <legend>투어에 포함된 식사</legend>
          {MEALS.map((meal) => (
            <label key={meal}>
              <input
                type="checkbox"
                checked={draft.meals.includes(meal)}
                onChange={(e) => set({ meals: MEALS.filter((m) => (m === meal ? e.target.checked : draft.meals.includes(m))) })}
              />
              {SLOT_LABELS[meal]}
            </label>
          ))}
        </fieldset>
        {problem && <p className={styles.hint}>{problem}</p>}
        <div className={styles.buttons}>
          <button type="button" onClick={() => setDraft(null)}>
            취소
          </button>
          <button type="submit" className={styles.save} disabled={Boolean(problem)}>
            저장
          </button>
        </div>
      </form>
    );
  }

  if (!tour) {
    return editing ? (
      <button type="button" className={styles.add} onClick={() => setDraft(EMPTY)}>
        <Flag size={14} /> 이날 일일 투어 넣기
      </button>
    ) : null;
  }

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <Flag size={16} />
        <strong>{tour.name}</strong>
        {editing && (
          <>
            <button type="button" aria-label="투어 수정" onClick={() => setDraft(tour)}>
              <Pencil size={15} />
            </button>
            <button
              type="button"
              aria-label="투어 삭제"
              onClick={() => window.confirm(`'${tour.name}' 투어를 뺄까요?`) && onChange(null)}
            >
              <Trash2 size={15} />
            </button>
          </>
        )}
      </div>
      <p className={styles.time}>
        {tour.start} – {tour.end}
      </p>
      {tour.meet && (
        <p>
          만나는 곳: {tour.meet}{' '}
          <a href={directionsTo(tour.meet, city, lodging)} target="_blank" rel="noopener noreferrer">
            길찾기
          </a>
        </p>
      )}
      {tour.meals.length > 0 && <p>식사 포함: {tour.meals.map((m) => SLOT_LABELS[m]).join('·')}</p>}
      {tour.note && <p className={styles.note}>{tour.note}</p>}
      {warning && <p className={styles.warning}>{warning}</p>}
    </div>
  );
}
