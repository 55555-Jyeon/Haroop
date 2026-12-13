import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { haversineKm, type LatLng } from '../../lib/geo';
import { formatKm } from '../../lib/travelTimesApi';
import type { Place } from '../../types';
import { PlaceLinks } from '../PlaceLinks';
import styles from './style.module.scss';

interface AlternativesProps {
  /** "다른 공원", "점심 추천 식당" 같은 이름 */
  label: string;
  places: Place[];
  city: string;
  /** 거리를 잴 기준 */
  from?: LatLng;
  /** 지금 곳 대신 고른 곳으로. 없으면 버튼을 만들지 않는다 */
  onSwap?: (place: Place) => void;
  onAdd?: (place: Place) => void;
  addLabel?: string;
}

/** 일정 아래에 접어 두는 다른 후보들 */
export function Alternatives({ label, places, city, from, onSwap, onAdd, addLabel = '더 가기' }: AlternativesProps) {
  const [open, setOpen] = useState(false);
  if (places.length === 0) return null;

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen(!open)}>
        {label} {places.length}곳 {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>
      {open && (
        <ul className={styles.list}>
          {places.map((place) => (
            <li key={place.id}>
              <div className={styles.info}>
                <PlaceLinks place={place} city={city} className={styles.name} />
                <span>
                  {[from && `직선 ${formatKm(haversineKm(from, place))}`, place.note].filter(Boolean).join(' · ')}
                </span>
              </div>
              {onSwap && (
                <button type="button" aria-label={`${place.name}(으)로 바꾸기`} onClick={() => onSwap(place)}>
                  바꾸기
                </button>
              )}
              {onAdd && (
                <button type="button" aria-label={`${place.name} ${addLabel}`} onClick={() => onAdd(place)}>
                  {addLabel}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
