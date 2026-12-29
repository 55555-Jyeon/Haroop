import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { ExternalLink, Plus, Search, X } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { findMapLink, readMapLink } from '../../lib/googleLink';
import { mapSearchUrl } from '../../lib/placeLinks';
import { searchPlaces } from '../../lib/placeSearch';
import { nearestBeforeMeal, restaurantSearchUrl } from '../../lib/restaurantSearch';
import { sortByCity } from '../../lib/searchSort';
import { MEALS, SLOT_LABELS, type MealType } from '../../lib/slots';
import { dayName } from '../../lib/dayLabel';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { Place, UnlocatedType } from '../../types';
import { PlaceLinks } from '../PlaceLinks';
import styles from './style.module.scss';

interface AddToDayDialogProps {
  folderId: string;
  day: number;
  /** 끼니 자리에서 열었으면 그 끼니 */
  meal?: MealType;
  /** 있으면 넣는 대신 이 장소를 바꾼다 */
  swapId?: string;
  /** 직접 입력한 자유·투어 일정 안에 넣는다 */
  inTour?: boolean;
  /** 위치 미확인으로 남긴 곳의 위치를 채우는 중. 넣으면 그 항목은 지운다 */
  resolving?: UnlocatedType;
  onClose: () => void;
}

type SearchStatusType = 'idle' | 'loading' | 'done' | 'error';

/** 식당을 찾을 기준 위치: 일정 속 장소 id 또는 내 위치 */
const MY_LOCATION = 'me';

/** 그날 일정에 넣을 장소나 식당 고르기: 담아 둔 곳 또는 새로 검색 */
export function AddToDayDialog({ folderId, day, meal: initialMeal, swapId, inTour, resolving, onClose }: AddToDayDialogProps) {
  const folder = usePlaceStore((s) => s.folders.find((f) => f.id === folderId));
  const addPlaceToDay = usePlaceStore((s) => s.addPlaceToDay);
  const swapPlace = usePlaceStore((s) => s.swapPlace);
  const [meal, setMeal] = useState(initialMeal);
  const [query, setQuery] = useState(resolving?.localName ?? resolving?.name ?? '');
  const [linkNote, setLinkNote] = useState<{ text: string; name?: string } | null>(null);
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<SearchStatusType>('idle');
  const [origin, setOrigin] = useState<string>();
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
    setLinkNote(null);
    try {
      let term = query.trim();
      if (findMapLink(term)) {
        const link = await readMapLink(term, controller.signal);
        const name = resolving?.name ?? link?.name;
        if (link?.lat !== undefined && link.lng !== undefined) {
          setResults([
            {
              id: `gmap-${link.lat},${link.lng}`,
              name: name ?? '지도에서 고른 곳',
              ...(link.name && link.name !== name && { localName: link.name }),
              category: meal ? '음식점' : '관광지',
              lat: link.lat,
              lng: link.lng,
            },
          ]);
          return setStatus('done');
        }
        if (!link?.name) {
          setResults([]);
          setLinkNote({ text: '이 링크에서는 위치를 읽지 못했어요. 지도에서 장소를 연 뒤 주소창의 긴 주소를 붙여 넣어 주세요.' });
          return setStatus('idle');
        }
        term = link.name;
        setLinkNote({ text: `링크에 위치가 없어 '${term}' 이름으로 찾았어요.`, name: term });
      }
      const found = await searchPlaces([term, folder.country].filter(Boolean).join(' '), controller.signal);
      setResults(sortByCity(found, folder));
      setStatus('done');
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error);
      setStatus('error');
    }
  };

  const add = (place: Place) => {
    if (swapId) swapPlace(folderId, swapId, place, day);
    else addPlaceToDay(folderId, place, day, meal, undefined, inTour);
    if (resolving) usePlaceStore.getState().removeUnlocated(folderId, day, resolving.name);
    onClose();
  };

  const avoid = folder.prefs?.avoid ?? [];
  // 그날 일정의 장소(방문 순서)와 숙소를 기준 위치로 고를 수 있다
  const byId = new Map(folder.places.map((p) => [p.id, p]));
  const dayStops = (folder.itinerary?.days.find((d) => d.day === day)?.placeIds ?? [])
    .map((id) => byId.get(id))
    .filter((p): p is Place => Boolean(p) && p?.id !== swapId);
  const anchors = [...dayStops, ...(folder.lodging ? [folder.lodging] : [])];
  // 고르기 전에는 끼니 자리 바로 앞 장소, 그날 장소가 없으면 숙소
  const source = origin ?? (meal && nearestBeforeMeal(dayStops, meal)?.id) ?? folder.lodging?.id ?? MY_LOCATION;
  const anchor = anchors.find((p) => p.id === source);

  const row = (place: Place) => (
    <li key={place.id} className={styles.row}>
      <div className={styles.info}>
        <PlaceLinks place={place} city={city} className={styles.name} />
        <span>
          {(place.note ? [place.note, place.category] : [place.category, place.address ?? place.localName])
            .filter(Boolean)
            .join(' · ')}
        </span>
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
            <Dialog.Title className={styles.title}>{swapId ? `${dayName(day)} 식당 바꾸기` : `${dayName(day)}에 추가`}</Dialog.Title>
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

          {meal && (
            <>
              <select
                className={styles.origin}
                aria-label="식당을 찾을 기준 위치"
                value={anchor?.id ?? MY_LOCATION}
                onChange={(e) => setOrigin(e.target.value)}
              >
                <option value={MY_LOCATION}>내 위치 근처</option>
                {anchors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === folder.lodging?.id ? `숙소(${p.name})` : p.name} 근처
                  </option>
                ))}
              </select>
              <a className={styles.nearby} href={restaurantSearchUrl(anchor, city, meal)} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={15} /> 구글 지도에서 {SLOT_LABELS[meal]} 식당 찾기
              </a>
              <p className={styles.message}>마음에 드는 곳의 [공유]에서 링크를 복사해 아래에 붙여 넣으세요.</p>
              {avoid.length > 0 && (
                <p className={styles.warning}>
                  못 먹는 음식({avoid.join('·')})은 구글 지도 검색에서 걸러지지 않아요. 식당에 꼭 직접 확인하세요.
                </p>
              )}
            </>
          )}

          <form className={styles.form} onSubmit={handleSearch}>
            <input
              value={query}
              maxLength={2000}
              aria-label="검색어"
              placeholder={meal ? '식당 이름이나 구글 지도 링크' : '장소 이름이나 구글 지도 링크'}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" disabled={!query.trim() || status === 'loading'}>
              <Search size={15} /> {status === 'loading' ? '검색 중' : '검색'}
            </button>
          </form>
          {/* 검색어 위는 고정하고 여기부터만 스크롤한다 */}
          <div className={styles.body}>
            {linkNote && (
              <p className={styles.message}>
                {linkNote.text}{' '}
                {linkNote.name && !resolving && results.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      usePlaceStore.getState().addUnlocated(folderId, day, [{ name: linkNote.name! }]);
                      onClose();
                    }}
                  >
                    이름만 남기기
                  </button>
                )}
              </p>
            )}
            {status === 'error' && <p className={styles.message}>검색에 실패했어요. 잠시 후 다시 시도해 주세요.</p>}
            {status === 'done' && results.length === 0 && (
              <p className={styles.message}>검색 결과가 없어요. 영문·현지어 이름으로도 검색해 보세요.</p>
            )}
            {results.length > 0 && <ul className={styles.list}>{results.map(row)}</ul>}
            {/* 검색 데이터에 없거나 엉뚱한 곳이 나올 때: 구글 지도에서 찾아 링크를 붙여 넣는다 */}
            {status === 'done' && !findMapLink(query) && query.trim() && (
              <>
                <a className={styles.nearby} href={mapSearchUrl(query.trim(), folder.country)} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={15} /> 원하는 곳이 없으면 구글 지도에서 찾기
                </a>
                <p className={styles.message}>그곳의 [공유]에서 링크를 복사해 위 칸에 붙여 넣으세요.</p>
              </>
            )}

            {saved.length > 0 && (
              <>
                <h3 className={styles.sub}>담아 둔 곳에서 고르기</h3>
                <ul className={styles.list}>{saved.map(row)}</ul>
              </>
            )}
            <p className={styles.message}>검색 데이터 © OpenStreetMap contributors</p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
