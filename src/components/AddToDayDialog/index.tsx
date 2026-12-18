import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import { LocateFixed, Plus, Search, X } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { mealAnchor } from '../../lib/meals';
import { findMapLink, readMapLink } from '../../lib/googleLink';
import { searchPlaces } from '../../lib/placeSearch';
import {
  getCurrentPosition,
  requestNearbyRestaurants,
  SORT_LABELS,
  sortRestaurants,
  toRestaurantPlace,
  type NearbyRestaurantType,
  type NearbySortType,
} from '../../lib/restaurantApi';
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
type NearbyStatusType = 'idle' | 'locating' | 'loading' | 'done' | 'denied' | 'unavailable' | 'not-configured' | 'rate-limited' | 'error';

/** 근처 식당을 찾는 기준 위치: 지금 내 위치 또는 일정 속 장소 id */
const MY_LOCATION = 'gps';
/** 그 끼니가 들어갈 자리의 앞뒤 장소 한가운데 */
const AROUND_MEAL = 'around';

/** 정렬한 뒤 보여 줄 식당 수 */
const NEARBY_SHOWN = 8;

const NEARBY_MESSAGES: Partial<Record<NearbyStatusType, string>> = {
  locating: '내 위치를 확인하고 있어요.',
  loading: '근처 식당을 찾고 있어요.',
  denied: '위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.',
  unavailable: '내 위치를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.',
  'not-configured': '근처 식당 추천은 아직 준비 중이에요. (서버에 구글 장소 키가 필요해요)',
  'rate-limited': '요청이 많아요. 잠시 후 다시 시도해 주세요.',
  error: '근처 식당을 불러오지 못했어요.',
};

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
  const [nearbyStatus, setNearbyStatus] = useState<NearbyStatusType>('idle');
  const [nearby, setNearby] = useState<NearbyRestaurantType[]>([]);
  const [sort, setSort] = useState<NearbySortType>('balanced');
  const [origin, setOrigin] = useState(AROUND_MEAL);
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
      setResults(await searchPlaces([term, folder.country].filter(Boolean).join(' '), controller.signal));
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
  const dayPlan = folder.itinerary?.days.find((d) => d.day === day);
  const around = meal ? mealAnchor(dayStops, meal, dayPlan?.start, dayPlan?.end) : null;
  // 앞뒤 장소를 알 수 없으면 내 위치로 돌아간다
  const source = origin === AROUND_MEAL && !around ? MY_LOCATION : origin;
  const anchor = anchors.find((p) => p.id === source);
  const target = source === AROUND_MEAL ? around : anchor ?? null;

  const findNearby = async () => {
    if (!meal) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setNearby([]);
    setNearbyStatus(target ? 'loading' : 'locating');
    const position = target ? ({ status: 'ok', lat: target.lat, lng: target.lng } as const) : await getCurrentPosition();
    if (controller.signal.aborted) return;
    if (position.status !== 'ok') return setNearbyStatus(position.status);
    setNearbyStatus('loading');
    try {
      const result = await requestNearbyRestaurants(position.lat, position.lng, meal, avoid, controller.signal);
      if (result.status !== 'ok') return setNearbyStatus(result.status);
      setNearby(result.restaurants);
      setNearbyStatus('done');
    } catch {
      // 닫히거나 다른 요청으로 바뀌어 중단된 경우
    }
  };

  const nearbyPlaces = meal ? sortRestaurants(nearby, sort).slice(0, NEARBY_SHOWN).map((r) => toRestaurantPlace(r, meal)) : [];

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
                onClick={() => {
                  setMeal(kind);
                  setNearbyStatus('idle');
                  setNearby([]);
                }}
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
                value={source}
                onChange={(e) => {
                  setOrigin(e.target.value);
                  setNearbyStatus('idle');
                  setNearby([]);
                }}
              >
                {around && <option value={AROUND_MEAL}>{SLOT_LABELS[meal]} 자리 근처 (앞뒤 장소 중간)</option>}
                <option value={MY_LOCATION}>내 위치 근처</option>
                {anchors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === folder.lodging?.id ? `숙소(${p.name})` : p.name} 근처
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={styles.nearby}
                disabled={nearbyStatus === 'locating' || nearbyStatus === 'loading'}
                onClick={findNearby}
              >
                <LocateFixed size={15} /> {target ? '선택한 곳' : '내 위치'} 근처 {SLOT_LABELS[meal]} 식당 추천
              </button>
              {NEARBY_MESSAGES[nearbyStatus] && <p className={styles.message}>{NEARBY_MESSAGES[nearbyStatus]}</p>}
              {nearbyStatus === 'done' && nearbyPlaces.length === 0 && (
                <p className={styles.message}>근처에 조건에 맞는 식당이 없어요. 검색으로 찾아 보세요.</p>
              )}
              {nearbyPlaces.length > 0 && (
                <>
                  <div className={styles.sorts} role="radiogroup" aria-label="정렬">
                    {(Object.keys(SORT_LABELS) as NearbySortType[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={sort === mode}
                        className={clsx({ [styles.active]: sort === mode })}
                        onClick={() => setSort(mode)}
                      >
                        {SORT_LABELS[mode]}
                      </button>
                    ))}
                  </div>
                  <ul className={styles.list}>{nearbyPlaces.map(row)}</ul>
                  <p className={styles.message}>별점·리뷰는 Google 지도 기준이에요(별점 4.0↑, 리뷰 50개↑).</p>
                  {avoid.length > 0 && (
                    <p className={styles.warning}>
                      못 먹는 음식({avoid.join('·')})은 음식 종류로만 걸렀어요. 알레르기는 식당에 꼭 직접 확인하세요.
                    </p>
                  )}
                </>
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
