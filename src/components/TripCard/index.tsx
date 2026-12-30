import clsx from 'clsx';
import { ChevronRight } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { tripHash } from '../../lib/route';
import { coverPhoto } from '../../lib/review';
import { flightSummary } from '../../lib/summary';
import { usePlaceStore } from '../../store/usePlaceStore';
import { useShareStore } from '../../store/useShareStore';
import type { Folder } from '../../types';
import styles from './style.module.scss';

const dotted = (date: string) => date.replace(/-/g, '.');

interface TripCardProps {
  folder: Folder;
  /** 항공편 입력 여부도 보여 준다 */
  showFlight?: boolean;
  /** 있으면 여행을 여는 대신 고르는 카드가 된다. range는 shift를 누른 채 골랐는지 */
  onSelect?: (range: boolean) => void;
  selected?: boolean;
  disabled?: boolean;
}

/** 여행 하나를 여는 카드 */
export function TripCard({ folder, showFlight, onSelect, selected, disabled }: TripCardProps) {
  const { trip } = folder;
  const shared = usePlaceStore((s) => s.sharedIds.includes(folder.id));
  const sharedReview = useShareStore((s) => s.reviews[folder.id]?.[s.me?.uid ?? '']);
  const cover = coverPhoto(folder, shared ? sharedReview : folder.review);
  const destination = trip && findAirport(trip.destinationCode)?.city;
  const content = (
    <>
      {cover && <img className={styles.photo} src={cover} alt="" />}
      <span className={styles.name}>
        {folder.name}
        {destination && destination !== folder.name && <small> · {destination}</small>}
      </span>
      <span className={styles.meta}>
        {trip ? `${dotted(trip.startDate)} ~ ${dotted(trip.endDate).slice(5)}` : '날짜 미정'}
        {' · '}장소 {folder.places.length}곳
        {shared && ' · 함께'}
        {showFlight && trip && ` · ${flightSummary(trip) ? '항공편 입력됨' : '항공편 없음'}`}
      </span>
      {!onSelect && <ChevronRight size={18} className={styles.arrow} />}
    </>
  );

  if (!onSelect) {
    return (
      <a className={styles.trip} href={tripHash(folder.id)}>
        {content}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={clsx(styles.trip, styles.selectable, { [styles.selected]: selected })}
      aria-pressed={selected}
      disabled={disabled}
      onClick={(event) => onSelect(event.shiftKey)}
    >
      {content}
    </button>
  );
}
