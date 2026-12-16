import { useState, type FormEvent } from 'react';
import { flightProblem, MAX_TRIP_DAYS, tripDayCount } from '../../lib/trip';
import type { TripInfo } from '../../types';
import { AirportField } from '../AirportField';
import { ConceptField } from '../ConceptField';
import styles from './style.module.scss';

export type TripRangeType = Pick<TripInfo, 'originCode' | 'destinationCode' | 'startDate' | 'endDate'> &
  Required<
    Pick<
      TripInfo,
      'outboundDepartDate' | 'outboundDepartTime' | 'arrivalTime' | 'departureTime' | 'returnArriveDate' | 'returnArriveTime'
    >
  >;

interface TripFormProps {
  initial?: TripInfo;
  submitLabel: string;
  /** 있으면 여행 컨셉 칸을 보여 주고, 컨셉을 적었을 때 버튼 문구를 이걸로 바꾼다 */
  draftLabel?: string;
  onSubmit: (range: TripRangeType, concept: string) => void;
  onCancel?: () => void;
}

const EMPTY: TripInfo = { originCode: 'ICN', destinationCode: '', startDate: '', endDate: '' };

/** 출발지·도착지·여행 기간 입력 */
export function TripForm({ initial = EMPTY, submitLabel, draftLabel, onSubmit, onCancel }: TripFormProps) {
  const [concept, setConcept] = useState('');
  const [range, setRange] = useState<TripRangeType>({
    originCode: initial.originCode,
    destinationCode: initial.destinationCode,
    startDate: initial.startDate,
    endDate: initial.endDate,
    outboundDepartDate: initial.outboundDepartDate ?? '',
    outboundDepartTime: initial.outboundDepartTime ?? '',
    arrivalTime: initial.arrivalTime ?? '',
    departureTime: initial.departureTime ?? '',
    returnArriveDate: initial.returnArriveDate ?? '',
    returnArriveTime: initial.returnArriveTime ?? '',
  });
  const set = (patch: Partial<TripRangeType>) => setRange((prev) => ({ ...prev, ...patch }));

  const { originCode, destinationCode, startDate, endDate } = range;
  const dayCount = tripDayCount(startDate, endDate);

  const findProblem = () => {
    if (originCode && originCode === destinationCode) return '출발지와 도착지가 같아요.';
    if (startDate && endDate && dayCount === 0) return '오는 날은 가는 날과 같거나 뒤여야 해요.';
    const flight = flightProblem(range);
    if (flight) return flight;
    if (dayCount > MAX_TRIP_DAYS) return `여행 기간은 최대 ${MAX_TRIP_DAYS}일까지 넣을 수 있어요.`;
    return null;
  };
  const problem = findProblem();
  // 항공 일시는 모두 넣어야 한다
  const filled = Object.values(range).every(Boolean);
  const canSubmit = filled && dayCount > 0 && !problem;

  /** 날짜 하나와 시각 하나를 묶은 입력 */
  const moment = (
    label: string,
    date: string,
    time: string,
    onDate: (value: string) => void,
    onTime: (value: string) => void,
  ) => (
    <div className={styles.moment}>
      <span>{label}</span>
      <div>
        <input type="date" aria-label={`${label} 날짜`} value={date} onChange={(e) => onDate(e.target.value)} />
        <input type="time" aria-label={`${label} 시각`} value={time} onChange={(e) => onTime(e.target.value)} />
      </div>
    </div>
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSubmit) onSubmit(range, concept.trim());
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.row}>
        <AirportField
          label="출발지"
          placeholder="도시·공항 검색"
          value={originCode}
          onChange={(code) => set({ originCode: code })}
        />
        <AirportField
          regionToggle
          label="도착지"
          placeholder="도시·공항 검색"
          value={destinationCode}
          onChange={(code) => set({ destinationCode: code })}
        />
      </div>
      <fieldset className={styles.leg}>
        <legend>가는 편</legend>
        <div className={styles.row}>
          {moment(
            '출발 (출발지 시각)',
            range.outboundDepartDate,
            range.outboundDepartTime,
            // 도착일을 따로 고치지 않았으면 출발일을 따라간다
            (next) =>
              set({
                outboundDepartDate: next,
                ...((!startDate || startDate === range.outboundDepartDate) && { startDate: next }),
              }),
            (next) => set({ outboundDepartTime: next }),
          )}
          {moment(
            '도착 (현지 시각)',
            startDate,
            range.arrivalTime,
            (next) => set({ startDate: next, ...(endDate && endDate < next ? { endDate: next } : {}) }),
            (next) => set({ arrivalTime: next }),
          )}
        </div>
      </fieldset>
      <fieldset className={styles.leg}>
        <legend>오는 편</legend>
        <div className={styles.row}>
          {moment(
            '출발 (현지 시각)',
            endDate,
            range.departureTime,
            (next) =>
              set({
                endDate: next,
                ...((!range.returnArriveDate || range.returnArriveDate === endDate) && { returnArriveDate: next }),
              }),
            (next) => set({ departureTime: next }),
          )}
          {moment(
            '도착 (돌아온 곳 시각)',
            range.returnArriveDate,
            range.returnArriveTime,
            (next) => set({ returnArriveDate: next }),
            (next) => set({ returnArriveTime: next }),
          )}
        </div>
      </fieldset>

      {draftLabel && <ConceptField value={concept} onChange={setConcept} />}

      <div className={styles.footer}>
        <p className={styles.hint}>
          {problem ?? (dayCount ? `${dayCount - 1}박 ${dayCount}일${filled ? '' : ' · 출발·도착 일시를 모두 넣어 주세요'}` : '')}
        </p>
        {onCancel && (
          <button type="button" className={styles.cancel} onClick={onCancel}>
            취소
          </button>
        )}
        <button type="submit" className={styles.submit} disabled={!canSubmit}>
          {draftLabel && concept.trim() ? draftLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
