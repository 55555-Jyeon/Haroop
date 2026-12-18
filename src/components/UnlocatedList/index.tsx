import { MapPin, MapPinOff, Search, X } from 'lucide-react';
import { mapSearchUrl } from '../../lib/placeLinks';
import type { UnlocatedType } from '../../types';
import styles from './style.module.scss';

interface UnlocatedListProps {
  places: UnlocatedType[];
  city: string;
  /** 없으면 보기 전용 */
  onRemove?: (name: string) => void;
  onLocate?: (place: UnlocatedType) => void;
}

/** 지도에 표시하지 못하고 이름만 남긴 곳 */
export function UnlocatedList({ places, city, onRemove, onLocate }: UnlocatedListProps) {
  if (places.length === 0) return null;
  return (
    <div className={styles.wrap}>
      <p className={styles.title}>
        <MapPinOff size={14} aria-hidden="true" /> 위치 미확인 {places.length}곳
      </p>
      <ul>
        {places.map((place) => (
          <li key={place.name}>
            <span className={styles.name}>
              {place.name}
              {place.localName && <small>{place.localName}</small>}
            </span>
            <a href={mapSearchUrl(place.localName ?? place.name, city)} target="_blank" rel="noopener noreferrer">
              <Search size={13} aria-hidden="true" /> 지도 검색
            </a>
            {onLocate && (
              <button type="button" aria-label={`${place.name} 위치 넣기`} title="위치 넣기" onClick={() => onLocate(place)}>
                <MapPin size={15} />
              </button>
            )}
            {onRemove && (
              <button type="button" aria-label={`${place.name} 지우기`} onClick={() => onRemove(place.name)}>
                <X size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
