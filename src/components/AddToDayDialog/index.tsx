import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { Plus, Search, X } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { searchPlaces } from '../../lib/placeSearch';
import { MEALS, SLOT_LABELS, type MealType } from '../../lib/slots';
import { dayName } from '../../lib/dayLabel';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { Place } from '../../types';
import { PlaceLinks } from '../PlaceLinks';
import styles from './style.module.scss';

interface AddToDayDialogProps {
  folderId: string;
  day: number;
  /** 끼니 자리에서 열었으면 그 끼니 */
  meal?: MealType;
  onClose: () => void;
}

type SearchStatusType = 'idle' | 'loading' | 'done' | 'error';

/** 그날 일정에 넣을 장소나 식당 고르기: 담아 둔 곳 또는 새로 검색 */
export function AddToDayDialog({ folderId, day, meal: initialMeal, onClose }: AddToDayDialogProps) {
  const folder = usePlaceStore((s) => s.folders.find((f) => f.id === folderId));
  const addPlaceToDay = usePlaceStore((s) => s.addPlaceToDay);
  const [meal, setMeal] = useState(initialMeal);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<SearchStatusType>('idle');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(function abortSearchOnUnmount() {
    return () => abortRef.current?.abort();
  }, []);

  if (!folder) return null;

  const city = (folder.trip && findAirport(folder.trip.destinationCode)?.city) ?? folder.country;
  const inDay = new Set(folder.itinerary?.days.find((d) => d.day === day)?.placeIds);
  const saved = folder.places.filter((p) => !inDay.has(p.id));

  const handleSearch = async (event: FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('loading');
    try {
      setResults(await searchPlaces([query.trim(), folder.country].filter(Boolean).join(' '), controller.signal));
      setStatus('done');
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error);
      setStatus('error');
    }
  };

  const add = (place: Place) => {
    addPlaceToDay(folderId, place, day, meal);
    onClose();
  };

  const row = (place: Place) => (
    <li key={place.id} className={styles.row}>
      <div className={styles.info}>
        <PlaceLinks place={place} city={city} className={styles.name} />
        <span>{[place.category, place.address ?? place.localName].filter(Boolean).join(' · ')}</span>
      </div>
      <button type="button" aria-label={`${place.name} 넣기`} disabled={folder.lodging?.id === place.id} onClick={() => add(place)}>
        <Plus size={15} /> 넣기
      </button>
    </li>
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>{dayName(day)}에 추가</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="닫기">
              <X size={18} />
            </Dialog.Close>
          </div>

          <div className={styles.kinds} role="radiogroup" aria-label="넣을 종류">
            {[undefined, ...MEALS].map((kind) => (
              <button
                key={kind ?? 'place'}
                type="button"
                role="radio"
                aria-checked={meal === kind}
                className={clsx({ [styles.active]: meal === kind })}
                onClick={() => setMeal(kind)}
              >
                {kind ? SLOT_LABELS[kind] : '장소'}
              </button>
            ))}
          </div>

          <form className={styles.form} onSubmit={handleSearch}>
            <input
              value={query}
              maxLength={80}
              aria-label="검색어"
              placeholder={meal ? '식당 이름으로 검색' : '장소 이름으로 검색'}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" disabled={!query.trim() || status === 'loading'}>
              <Search size={15} /> {status === 'loading' ? '검색 중' : '검색'}
            </button>
          </form>
          {status === 'error' && <p className={styles.message}>검색에 실패했어요. 잠시 후 다시 시도해 주세요.</p>}
          {status === 'done' && results.length === 0 && (
            <p className={styles.message}>검색 결과가 없어요. 영문·현지어 이름으로도 검색해 보세요.</p>
          )}
          {results.length > 0 && <ul className={styles.list}>{results.map(row)}</ul>}

          {saved.length > 0 && (
            <>
              <h3 className={styles.sub}>담아 둔 곳에서 고르기</h3>
              <ul className={styles.list}>{saved.map(row)}</ul>
            </>
          )}
          <p className={styles.message}>검색 데이터 © OpenStreetMap contributors</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
