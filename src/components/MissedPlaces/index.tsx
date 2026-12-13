import { Search } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import type { MissedPlace } from '../../lib/draft';
import { mapSearchUrl } from '../../lib/placeLinks';
import type { Folder } from '../../types';
import styles from './style.module.scss';

/** 지도에서 확인하지 못해 뺀 곳. 누르면 구글 지도에서 이름으로 찾는다 */
export function MissedPlaces({ folder, places }: { folder: Folder; places: MissedPlace[] }) {
  const city = (folder.trip && findAirport(folder.trip.destinationCode)?.city) ?? '';
  return (
    <ul className={styles.list} aria-label="지도에서 확인되지 않은 곳">
      {places.map((place) => (
        <li key={place.localName}>
          <a href={mapSearchUrl(place.localName, city)} target="_blank" rel="noopener noreferrer">
            <Search size={12} aria-hidden="true" />
            {place.name}
            {place.localName !== place.name && <span>{place.localName}</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}
