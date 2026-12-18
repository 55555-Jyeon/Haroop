import { Fragment, useEffect, useRef, useState } from 'react';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AIRPORT_LEAD_MIN, checkDay, fatalProblems, LONG_LEG_MIN, type DayStatusType } from '../../lib/dayCheck';
import { RETURN_BY_OPTIONS, useReturnBy } from './useReturnBy';
import {
  BedDouble,
  Check,
  ExternalLink,
  Lightbulb,
  ListChecks,
  MapPin,
  Pencil,
  Plane,
  Plus,
  SlidersHorizontal,
  Utensils,
  X,
  SearchCheck,
  TriangleAlert,
  CheckCheck,
} from 'lucide-react';
import { isAirport, legMode, requestDayTravel } from '../../lib/airportLegs';
import { dayEnds } from '../../lib/itinerary';
import { mealGaps, mealsFor } from '../../lib/meals';
import { findAirport } from '../../lib/airports';
import { isMeal, SLOT_LABELS, type MealType } from '../../lib/slots';
import { haversineKm } from '../../lib/geo';
import { leaveForArrival } from '../../lib/confirm';
import { TimeInput } from '../TimeInput';
import { afterTour, isCarLeg, tourEnd } from '../../lib/tour';
import { TourCard } from './TourCard';
import { UnlocatedList } from '../UnlocatedList';
import { fitToDeparture } from '../../lib/fitFlight';
import { buildSchedule, formatClock, parseClock, WALK_LIMIT_MIN, type ScheduleItemType } from '../../lib/schedule';
import { legTime, plannedMode } from '../../lib/legs';
import { transitKey } from '../../lib/transit';
import { dayStartMinutes } from '../../lib/trip';
import { fetchEachLeg, requestTransit, sampleDeparture } from '../../lib/transitApi';
import clsx from 'clsx';
import { buildDirectionsUrl, MAX_WAYPOINTS, type TravelModeType } from '../../lib/googleMaps';

import {
  formatDuration,
  formatKm,
  toDayCoordinates,
  type TravelTimesResultType,
} from '../../lib/travelTimesApi';
import { useCanEdit, usePlaceStore } from '../../store/usePlaceStore';
import type { Itinerary, Place, RoutedModeType, UnlocatedType } from '../../types';
import { alternativesFor } from '../../lib/variety';
import { AddToDayDialog } from '../AddToDayDialog';
import { CourseDialog } from '../CourseDialog';
import { Alternatives } from '../Alternatives';
import { PlaceActions } from '../PlaceActions';
import { PlaceLinks } from '../PlaceLinks';
import { TransitInput } from '../TransitInput';
import { StopTime } from '../StopTime';
import { dayDate, dayName } from '../../lib/dayLabel';
import { MoveMenu } from './MoveMenu';
import { DroppableDay, SortableStop } from './Sortable';
import styles from './style.module.scss';

interface ItineraryViewProps {
  folderId: string;
  itinerary: Itinerary;
  places: Place[];
  /** 보고 있는 날. null이면 전체 */
  focusDay: number | null;
  /** 다녀온 곳을 표시하는 중 */
  checking: boolean;
  /** 일정을 고치는 중. 아니면 아무것도 바꿀 수 없다 */
  editing: boolean;
  onModeChange: (mode: PlanModeType) => void;
  /** 지도와 일자 탭에 알릴 문제가 있는 날 */
  onStatusChange: (statuses: Partial<Record<number, DayStatusType>>) => void;
}

export type PlanModeType = 'view' | 'edit' | 'check';

type FetchStatusType = 'idle' | 'loading' | Exclude<TravelTimesResultType['status'], 'ok'>;

const MODE_OPTIONS: { value: TravelModeType; label: string }[] = [
  { value: 'walking', label: '도보' },
  { value: 'transit', label: '대중교통' },
  { value: 'driving', label: '차량' },
];

const MODE_LABEL: Record<TravelModeType, string> = { walking: '도보', transit: '대중교통', driving: '차량' };

const STATUS_MESSAGES: Partial<Record<FetchStatusType, string>> = {
  loading: '실제 이동 시간을 불러오는 중이에요…',
  'not-configured': '실제 이동 시간 서비스가 아직 연결되지 않아 직선 거리로 보여 드려요.',
  'rate-limited': '이동 시간 무료 사용량을 잠시 다 써서 직선 거리로 보여 드려요.',
  error: '실제 이동 시간을 불러오지 못해 직선 거리로 보여 드려요.',
};

interface Stop {
  key: string;
  place: Place;
  /** 방문 순서. 숙소·공항이면 null */
  order: number | null;
  label: string;
}

/** 일정 카드에 보여 줄 순서. 시작점·끝점(숙소·공항)이 있으면 앞뒤에 붙인다 */
function toStops(route: Place[], { start, end }: { start?: Place; end?: Place }): Stop[] {
  const visits = route.map((place, i) => ({ key: place.id, place, order: i + 1, label: place.category }));
  if (route.length === 0) return visits;
  return [
    ...(start ? [{ key: 'start', place: start, order: null, label: isAirport(start) ? '도착 공항' : '숙소 출발' }] : []),
    ...visits,
    ...(end ? [{ key: 'end', place: end, order: null, label: isAirport(end) ? '출발 공항' : '숙소 도착' }] : []),
  ];
}

/** 화면 낭독기에 읽어 주는 안내 */
const DRAG_INSTRUCTIONS =
  '스페이스나 엔터를 눌러 잡고, 방향키로 옮긴 뒤 다시 눌러 놓으세요. 취소하려면 Esc를 누르세요.';

/** 이 화면에서 자동으로 이미 물어본 대중교통 구간 */
const autoAsked = new Set<string>();

/** 서버에 키가 없으면 같은 화면에서 다시 요청하지 않는다 */
let routingNotConfigured = false;

export function ItineraryView(props: ItineraryViewProps) {
  const { folderId, itinerary, places, focusDay, checking, editing, onModeChange, onStatusChange } = props;
  const setTravelTimes = usePlaceStore((s) => s.setTravelTimes);
  const movePlaceInPlan = usePlaceStore((s) => s.movePlaceInPlan);
  const setTour = usePlaceStore((s) => s.setTour);
  const removeUnlocated = usePlaceStore((s) => s.removeUnlocated);
  const [course, setCourse] = useState<{ day: number; tour: string } | null>(null);
  const unlocated = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.unlocated);
  const canEdit = useCanEdit(folderId);
  // 함께 짜는 여행은 위의 [수정](수정 권한)이 수정 모드다
  const isShared = usePlaceStore((s) => s.sharedIds.includes(folderId));
  const [adding, setAdding] = useState<{ day: number; meal?: MealType; swapId?: string; inTour?: boolean; resolving?: UnlocatedType } | null>(null);
  const trip = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.trip);
  const prefs = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.prefs);
  const visits = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.visits);
  const dayStarts = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.dayStarts);
  const setVisit = usePlaceStore((s) => s.setVisit);
  const setDayStart = usePlaceStore((s) => s.setDayStart);
  const dayBreakfast = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.dayBreakfast);
  const tours = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.tours);
  const confirmed = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.confirmed) ?? [];
  const setConfirmed = usePlaceStore((s) => s.setConfirmed);
  /** 일정 전체 점검을 켰는지. 켜야 노란 표시가 보인다 */
  const [inspecting, setInspecting] = useState(false);
  const [returnBy, setReturnBy] = useReturnBy();
  // 그리면서 채우고, 달라졌을 때만 위에 알린다
  const statusRef = useRef<Partial<Record<number, DayStatusType>>>({});
  const sentRef = useRef('{}');
  useEffect(function reportDayStatuses() {
    const next = JSON.stringify(statusRef.current);
    if (next === sentRef.current) return;
    sentRef.current = next;
    onStatusChange({ ...statusRef.current });
  });
  const setDayBreakfast = usePlaceStore((s) => s.setDayBreakfast);
  const spares = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.spares);
  const addPlaceToDay = usePlaceStore((s) => s.addPlaceToDay);
  const swapPlace = usePlaceStore((s) => s.swapPlace);
  const country = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.country);
  const city = (trip && findAirport(trip.destinationCode)?.city) ?? country ?? '';
  const [draggingId, setDraggingId] = useState<string | null>(null);
  // 키보드로 끌 때 장소가 있는 일자 카드까지 대상이면, 방향키가 장소보다 카드를 먼저 잡는다
  const [byKeyboard, setByKeyboard] = useState(false);
  const sensors = useSensors(
    // 살짝 눌러도 끌리지 않게 조금 움직여야 시작한다
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const mode = usePlaceStore((s) => s.travelMode);
  const setMode = usePlaceStore((s) => s.setTravelMode);
  const transitMinutes = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.transitMinutes);
  const setTransitMinutes = usePlaceStore((s) => s.setTransitMinutes);
  const legModes = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.legModes);
  const legMinutes = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.legMinutes);
  const setLegMode = usePlaceStore((s) => s.setLegMode);
  const setLegMinutes = usePlaceStore((s) => s.setLegMinutes);
  const noTransit = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.noTransit);
  const savedWalkLimit = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.walkLimit);
  const setNoTransit = usePlaceStore((s) => s.setNoTransit);
  const setWalkLimit = usePlaceStore((s) => s.setWalkLimit);
  const walkLimit = savedWalkLimit ?? prefs?.walkLimit ?? WALK_LIMIT_MIN;
  const [status, setStatus] = useState<FetchStatusType>(routingNotConfigured ? 'not-configured' : 'idle');
  const transitLines = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.transitLines);
  const startDate = usePlaceStore((s) => s.folders.find((f) => f.id === folderId)?.trip?.startDate);
  const [loadingDay, setLoadingDay] = useState<number | null>(null);
  const [transitNotice, setTransitNotice] = useState<{ day: number; text: string } | null>(null);

  /** 비어 있는 구간을 조회해 채운다. 못 받은 구간은 어림값이 남고, 다음에 열 때 다시 묻는다 */
  const fillTransit = async (day: number, legs: [Place, Place][], signal?: AbortSignal) => {
    setLoadingDay(day);
    setTransitNotice(null);
    const { failed, stopped } = await fetchEachLeg(
      legs,
      ([from, to]) => requestTransit(from, to, sampleDeparture(startDate, day, from.lng), signal),
      ([from, to], result) => {
        const key = transitKey(from.id, to.id);
        if (result.status === 'ok') {
          setTransitMinutes(folderId, key, result.minutes, { from: from.id, lines: result.lines });
        } else {
          // 도보로 갈지 택시를 권할지는 걷는 기준에 따라 화면에서 정한다
          setNoTransit(folderId, key);
        }
        // 답을 받은 구간은 자동으로 다시 묻지 않는다 (직접 지운 값이 되살아나지 않게)
        autoAsked.add(`${folderId}:${key}`);
      },
    );
    if (failed) {
      setTransitNotice({ day, text: '대중교통 시간을 일부 불러오지 못해 어림한 시간을 보여 드려요. 다음에 열면 다시 불러와요.' });
    }
    setLoadingDay(null);
    return !stopped;
  };

  const mealGap = (day: number, meal: MealType, time: { arrive: number; leave: number } | undefined, editable: boolean) => (
    <li key={`gap-${meal}`} className={styles.gap}>
      <Utensils size={15} />
      <span>
        {SLOT_LABELS[meal]} <em>식당 미정</em>
        {time && (
          <em>
            {formatClock(time.arrive)} – {formatClock(time.leave)}
          </em>
        )}
      </span>
      {editable && (
        <button type="button" onClick={() => setAdding({ day, meal })}>
          식당 정하기
        </button>
      )}
      {editable && (
        <Alternatives
          label="추천 식당"
          places={(spares ?? []).filter((p) => p.slot === meal)}
          city={city}
          addLabel="넣기"
          onAdd={(place) => addPlaceToDay(folderId, place, day, meal)}
        />
      )}
    </li>
  );

  const byId = new Map(places.map((p) => [p.id, p]));
  // 확정한 날로는 옮기지 않는다
  const dayNumbers = itinerary.days.map((d) => d.day).filter((day) => !confirmed.includes(day));
  /** 빨강이 아닌 날을 모두 확정한다 */
  const confirmAll = () =>
    setConfirmed(
      folderId,
      itinerary.days.map((d) => d.day).filter((day) => statusRef.current[day] !== 'error'),
    );
  const stopsOf = (day: Itinerary['days'][number]) =>
    toStops(
      day.placeIds.flatMap((id) => byId.get(id) ?? []),
      dayEnds(day, itinerary.lodging),
    );
  /** 마지막 날의 각 장소에서 출발 공항까지. 바로 앞 장소는 이미 순서 구간에 있다 */
  const toAirport = (day: Itinerary['days'][number]): [Place, Place][] => {
    const stops = stopsOf(day);
    const airport = stops[stops.length - 1];
    if (day !== itinerary.days[itinerary.days.length - 1] || airport?.key !== 'end' || !isAirport(airport.place)) return [];
    return stops.slice(0, -2).filter((s) => s.order !== null).map((s) => [s.place, airport.place]);
  };
  /** 따로 고르지 않았을 때의 이동 수단. 대중교통이 없는 구간은 도보나 택시가 된다 */
  const autoModeOf = (dayIndex: number, stops: Stop[], from: Place, to: Place) => {
    const at = stops.findIndex((s) => s.place.id === from.id);
    const adjacent = stops[at + 1]?.place.id === to.id;
    if (isCarLeg(tours?.[itinerary.days[dayIndex].day], from, to)) return 'driving';
    return plannedMode(from, to, mode, {
      noTransit: noTransit?.[transitKey(from.id, to.id)],
      walkRoute: adjacent ? itinerary.travel?.walking?.[dayIndex]?.[at] : undefined,
      limit: walkLimit,
    });
  };
  const modeOf = (dayIndex: number, stops: Stop[], from: Place, to: Place) =>
    legModes?.[transitKey(from.id, to.id)] ?? autoModeOf(dayIndex, stops, from, to);
  // 일정에 실제로 쓰이는 도보·차량. 그 수단의 도로 시간을 받는다
  const usedModes = new Set(
    itinerary.days.flatMap((day, dayIndex) => {
      const stops = stopsOf(day);
      return stops.slice(1).map((s, i) => modeOf(dayIndex, stops, stops[i].place, s.place));
    }),
  );
  // 대중교통을 조회해야 하는 구간이 있는지. 모두 도보·택시로 정해졌어도 출처는 남긴다
  const usesTransit = usedModes.has('transit') || mode === 'transit';
  const routedModes = (['walking', 'driving'] as const).filter((m) => usedModes.has(m));
  /** 아직 이동 시간이나 도로 경로를 받지 않은 수단 */
  const missingModes = routedModes.filter(
    (m) => !itinerary.travel?.[m]?.some((day) => day !== null) || !itinerary.routePaths?.[m],
  );
  const nameOf = (id: string | number) => byId.get(String(id))?.name ?? '장소';

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggingId(null);
    const target = over?.data.current as { day: number; index?: number } | undefined;
    // 장소 위에 놓으면 그 자리, 일자 카드의 빈 곳에 놓으면 그날 끝
    if (target) movePlaceInPlan(folderId, String(active.id), target.day, target.index ?? Infinity);
  };
  useEffect(
    function fetchTravelTimesForModes() {
      // createdAt 0은 아직 저장되지 않은 빈 일정이라 받을 것이 없다
      if (!missingModes.length || !itinerary.createdAt || routingNotConfigured) return;

      const controller = new AbortController();
      const dayCoordinates = toDayCoordinates(itinerary.days, places, itinerary.lodging);
      const airportEnds = itinerary.days.map((day) => {
        const { start, end } = dayEnds(day, itinerary.lodging);
        return { start: isAirport(start), end: isAirport(end) };
      });
      const load = async (routed: RoutedModeType) => {
        const result = await requestDayTravel(routed, dayCoordinates, airportEnds, controller.signal);
        if (result.status === 'ok') {
          setTravelTimes(folderId, itinerary.createdAt, routed, result.days, result.paths);
          return 'idle';
        }
        if (result.status === 'not-configured') routingNotConfigured = true;
        return result.status;
      };
      setStatus('loading');
      Promise.all(missingModes.map(load))
        .then((results) => setStatus(results.find((r) => r !== 'idle') ?? 'idle'))
        .catch(() => undefined); // 취소됨
      return () => controller.abort();
    },
    // 받아 오면 missingModes가 줄어 멈춘다. 장소가 바뀌면 일정이 새로 만들어지므로 createdAt으로 충분
    [missingModes.join(), itinerary.createdAt, folderId],
  );

  useEffect(
    function fillTransitAutomatically() {
      if (!canEdit || !itinerary.createdAt) return;
      const controller = new AbortController();
      const run = async () => {
        const current = usePlaceStore.getState().folders.find((f) => f.id === folderId);
        for (const day of itinerary.days) {
          const points = stopsOf(day).map((s) => s.place);
          const legs = points
            .slice(1)
            .map((to, i): [Place, Place] => [points[i], to])
            // 돌아가는 날은 장소를 덜어 낼 수 있어, 어느 곳에서든 공항까지의 시간을 받아 둔다
            .concat(toAirport(day))
            .filter(([from, to]) => {
              const key = transitKey(from.id, to.id);
              if (isCarLeg(current?.tours?.[day.day], from, to)) return false;
              if ((current?.legModes?.[key] ?? mode) !== 'transit' || current?.noTransit?.[key]) return false;
              return current?.transitMinutes?.[key] === undefined && !autoAsked.has(`${folderId}:${key}`);
            });
          if (legs.length && !(await fillTransit(day.day, legs, controller.signal))) return;
        }
      };
      run().catch(() => undefined); // 취소됨
      return () => {
        controller.abort();
        setLoadingDay(null);
      };
    },
    // 일정이 바뀌면 createdAt이 바뀐다
    [mode, JSON.stringify(legModes), canEdit, itinerary.createdAt, folderId],
  );

  const message = usesTransit
    ? `대중교통 시간은 여행 날짜와 같은 요일의 오전 10시 시간표 기준 참고값이에요.${editing ? ' 구간마다 수단과 시간을 바꿀 수 있어요.' : ''}`
    : (STATUS_MESSAGES[status] ?? (editing ? '구간마다 수단과 시간을 바꿀 수 있어요.' : null));

  return (
    <div className={styles.wrap}>
      <div className={styles.summaryRow}>
        {itinerary.createdAt > 0 && (
          <span className={clsx(styles.badge, { [styles.aiBadge]: itinerary.source === 'ai' })}>
            {itinerary.manual ? '직접 정리' : itinerary.source === 'ai' ? 'AI 추천' : '거리 기반'}
          </span>
        )}
        {itinerary.summary && <p className={styles.summary}>{itinerary.summary}</p>}
        {canEdit && (
          <div className={styles.modeButtons}>
            {places.length > 0 && (
              <button
                type="button"
                className={clsx(styles.editButton, { [styles.editDone]: checking })}
                onClick={() => onModeChange(checking ? 'view' : 'check')}
              >
                {checking ? <Check size={15} /> : <ListChecks size={15} />} {checking ? '체크 완료' : '방문 체크'}
              </button>
            )}
            {!isShared && (
              <button
                type="button"
                className={clsx(styles.editButton, { [styles.editDone]: editing })}
                onClick={() => onModeChange(editing ? 'view' : 'edit')}
              >
                {editing ? <Check size={15} /> : <Pencil size={14} />} {editing ? '완료' : '일정 수정'}
              </button>
            )}
          </div>
        )}
      </div>

      {checking && <p className={styles.editHint}>다녀온 곳을 눌러 표시하세요. 안 간 곳은 시간 계산에서 빠져요.</p>}
      {editing && <p className={styles.editHint}>순서·장소·이동 시간을 바꿀 수 있어요. 손잡이를 끌거나 [옮기기]로 옮겨요.</p>}

      {(editing || message) && (
        <div className={styles.modeRow}>
          {editing && (
            <div className={styles.modeToggle} role="radiogroup" aria-label="이동 수단">
              {MODE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === option.value}
                  className={clsx(styles.modeButton, { [styles.modeActive]: mode === option.value })}
                  onClick={() => setMode(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {editing && mode === 'transit' && (
            <label className={styles.walkLimit}>
              대중교통이 없으면
              <select value={walkLimit} onChange={(e) => setWalkLimit(folderId, Number(e.target.value))}>
                {[10, 20, 30].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes}분
                  </option>
                ))}
              </select>
              까지 걷고, 넘으면 택시
            </label>
          )}
          {message && <p className={styles.modeMessage}>{message}</p>}
        </div>
      )}

      <div className={styles.inspect}>
        <button
          type="button"
          className={styles.editButton}
          aria-pressed={inspecting}
          onClick={() => setInspecting((on) => !on)}
        >
          <SearchCheck size={15} /> {inspecting ? '점검 닫기' : '일정 전체 점검'}
        </button>
        {canEdit && (
          <button type="button" className={styles.editButton} onClick={confirmAll}>
            <CheckCheck size={15} /> 전체 확정
          </button>
        )}
        {inspecting && (
          <label className={styles.returnBy}>
            귀가 목표
            <select value={returnBy} onChange={(e) => setReturnBy(Number(e.target.value))}>
              {RETURN_BY_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes / 60}:00까지
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={({ active, activatorEvent }) => {
          setDraggingId(String(active.id));
          setByKeyboard(activatorEvent instanceof KeyboardEvent);
        }}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDraggingId(null)}
        accessibility={{
          screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS },
          announcements: {
            onDragStart: ({ active }) => `${nameOf(active.id)}을(를) 잡았어요.`,
            onDragOver: ({ active, over }) =>
              over?.data.current ? `${nameOf(active.id)}이(가) ${dayName(over.data.current.day)} 위에 있어요.` : undefined,
            onDragEnd: ({ active, over }) =>
              over?.data.current
                ? `${nameOf(active.id)}을(를) ${dayName(over.data.current.day)}에 놓았어요.`
                : `${nameOf(active.id)}을(를) 원래 자리에 두었어요.`,
            onDragCancel: ({ active }) => `${nameOf(active.id)} 옮기기를 취소했어요.`,
          },
        }}
      >
      <ol className={styles.days}>
        {itinerary.days.map((day, dayIndex) => {
          const locked = confirmed.includes(day.day);
          const dayEditing = editing && !locked;
          const planned = day.placeIds.map((id) => byId.get(id)).filter((p): p is Place => Boolean(p));
          const ends = dayEnds(day, itinerary.lodging);
          /** 이동 수단·도로 시간은 저장된 순서를 기준으로 찾는다 */
          const plannedStops = toStops(planned, ends);
          // 두 장소 사이의 이동 시간. 받아 온 도로 시간은 일정 순서의 이웃한 구간에만 있다
          const timeOf = (from: Place, to: Place) => {
            const selected = modeOf(dayIndex, plannedStops, from, to);
            const key = transitKey(from.id, to.id);
            const at = plannedStops.findIndex((s) => s.place.id === from.id);
            const adjacent = plannedStops[at + 1]?.place.id === to.id;
            const route =
              selected !== 'transit' && adjacent ? itinerary.travel?.[selected]?.[dayIndex]?.[at] : undefined;
            const effective = legMode(selected, from, to);
            const saved = effective === 'transit' ? transitMinutes?.[key] : legMinutes?.[`${effective}:${key}`];
            return { ...legTime(from, to, selected, { saved, route, limit: walkLimit }), route };
          };
          const tour = tours?.[day.day];
          const usualStart = dayStarts?.[day.day] ?? dayStartMinutes(trip, dayIndex, prefs?.startAt);
          const hasInside = Boolean(tour) && planned.some((p) => p.inTour);
          // 일정 안에 넣은 곳이 있으면 그 시작 시각부터, 없으면 끝난 뒤부터 계산한다
          const dayStart = tour
            ? ((hasInside ? parseClock(tour.start) : tourEnd(tour)) ?? usualStart)
            : usualStart;
          /** 화면 순서 그대로: 장소 사이에 식당이 아직 없는 끼니를 끼워 시각을 계산한다 */
          const scheduleOf = (route: Place[], meals: MealType[]) => {
            // 투어가 있는 날은 투어에서 바로 움직이므로 출발 숙소·공항을 두지 않는다
            const stops = toStops(route, tour ? { end: ends.end } : ends);
            const inside = tour ? route.filter((p) => p.inTour).length : 0;
            const gaps = mealGaps(route.slice(inside), meals).map((gap) => ({ ...gap, index: gap.index + inside }));
            const items: ScheduleItemType[] = stops.map((s) => ({
              kind: 'place',
              key: s.key,
              place: s.place,
              anchor: s.order === null,
            }));
            const firstVisit = stops.length && stops[0].order === null ? 1 : 0;
            [...gaps].reverse().forEach((gap) => {
              const at = route.length ? firstVisit + gap.index : 0;
              items.splice(at, 0, { kind: 'gap', key: `gap-${gap.meal}`, meal: gap.meal });
            });
            // 일정 안의 곳 다음부터는 끝 시각 이후에 시작한다
            const next = items[firstVisit + inside];
            if (inside && next) next.from = tour && tourEnd(tour);
            const schedule = buildSchedule(items, {
              start: dayStart,
              visits,
              travel: (from, to) => {
                const { minutes, source } = timeOf(from, to);
                // 투어에서 돌아오는 시간은 투어 시간에 들어 있다. 공항은 비행기 시간이 걸려 있어 그대로 센다
                if (from.inTour && !to.inTour && !isAirport(to) && isCarLeg(tour, from, to)) {
                  return { minutes: 0, estimated: false };
                }
                return { minutes, estimated: source === 'walk' || source === 'estimate' };
              },
            });
            return { stops, gaps, ...schedule };
          };
          const departure = dayIndex === itinerary.days.length - 1 ? parseClock(trip?.departureTime ?? '') : undefined;
          const allMeals = mealsFor(trip, dayIndex, prefs, dayBreakfast?.[day.day]);
          // 투어가 있는 날은 투어가 끝난 뒤의 장소와 끼니만 남긴다
          const free = tour ? afterTour(planned, allMeals, tour) : { route: planned, meals: allMeals, dropped: [] as Place[] };
          const meals = free.meals;
          // 하루 시작이나 머문 시간을 직접 정한 날은 덜어 내지 않고 알려 주기만 한다
          const tuned =
            dayStarts?.[day.day] !== undefined ||
            planned.some((p) => visits?.[p.id]?.stay !== undefined || visits?.[p.id]?.leave !== undefined);
          // 돌아가는 날은 출발 2시간 전에 공항에 닿도록 AI가 넣은 곳을 덜어 낸다
          const fit =
            departure === undefined || tuned
              ? { route: free.route, meals, dropped: [] as Place[] }
              : fitToDeparture(
                  free.route,
                  meals,
                  (r, m) => (ends.end && isAirport(ends.end) ? scheduleOf(r, m).times.end?.arrive : undefined),
                  departure - AIRPORT_LEAD_MIN,
                );
          const { route, dropped } = fit;
          const marked = route.some((p) => visits?.[p.id]?.done);
          const visited = route.filter((p) => visits?.[p.id]?.done === 'visited').length;
          const visitCount = route.length;
          const sightCount = route.filter((p) => !isMeal(p.slot)).length;
          const mealCount = visitCount - sightCount;
          const { stops, gaps, times, estimated } = scheduleOf(route, fit.meals);
          // 직선 거리도 화면 순서(시작점 → … → 끝점)에 맞춘다 (받아 온 이동 시간 구간과 같은 순서)
          const straightKm = stops.slice(1).map((s, i) => haversineKm(stops[i].place, s.place));
          // 도보에서 공항 구간은 차량이라, 하루 전체 도보 링크에서는 공항을 뺀다
          const hasDrivingLeg = mode === 'walking' && stops.some((s) => isAirport(s.place));
          const mapStops = stops.map((s) => s.place).filter((p) => !hasDrivingLeg || !isAirport(p));
          const mapUrl = buildDirectionsUrl(mapStops, mode);
          const stopTimes = stops.slice(1).map((s, i) => timeOf(stops[i].place, s.place));
          const emptyLegs = stops
              .slice(1)
              .map((s, i): [Place, Place] => [stops[i].place, s.place])
              .filter(
                ([from, to]) =>
                  modeOf(dayIndex, plannedStops, from, to) === 'transit' &&
                  transitMinutes?.[transitKey(from.id, to.id)] === undefined,
              );
          const rough = stopTimes.some((t) => t.source === 'walk' || t.source === 'estimate');
          const totalMinutes = stopTimes.reduce((sum, t) => sum + t.minutes, 0);
          // 구간마다 수단이 다르면 '이동'으로 묶어 부른다
          const names = new Set(
            stops.slice(1).map((s, i) => {
              const from = stops[i].place;
              const selected = modeOf(dayIndex, plannedStops, from, s.place);
              const key = transitKey(from.id, s.place.id);
              const taxi = mode === 'transit' && !legModes?.[key] && noTransit?.[key] && selected === 'driving';
              return taxi ? '택시' : MODE_LABEL[selected];
            }),
          );
          const [onlyName] = names;
          const dayModeLabel =
            names.size > 1
              ? '이동'
              : hasDrivingLeg && onlyName === MODE_LABEL.walking
                ? '도보·차량'
                : (onlyName ?? MODE_LABEL[mode]);
          const timeLabel = stopTimes.length
            ? `${dayModeLabel} ${rough ? '약 ' : ''}${formatDuration(totalMinutes * 60)}`
            : `직선 ${formatKm(day.totalKm)}`;

          const last = stops[stops.length - 1];
          const endPlace = last?.key === 'end' ? last.place : undefined;
          const endTime = endPlace ? times.end : undefined;
          const lastVisit = [...stops].reverse().find((s) => s.order !== null && times[s.key]);
          const problems = fatalProblems({
            airportAt: endPlace && isAirport(endPlace) ? endTime?.arrive : undefined,
            departure,
            arrival: dayIndex === 0 ? parseClock(trip?.arrivalTime ?? '') : undefined,
            tourStart: tour && parseClock(tour.start),
            tourEnd: tour && tourEnd(tour),
          });
          // 직접 넣거나 옮긴 곳 때문에 늦는 경우
          const late = Boolean(endTime && departure !== undefined && endTime.arrive > departure - AIRPORT_LEAD_MIN);
          const issues = checkDay({
            empty: route.length === 0 && !tour,
            // 돌아가는 날은 귀가가 없다
            backAt:
              dayIndex === itinerary.days.length - 1 && departure !== undefined
                ? undefined
                : (endTime?.arrive ?? Math.max(...Object.values(times).map((t) => t.leave), 0)),
            returnBy,
            sights: sightCount,
            longLegs: stops.slice(1).flatMap((s, i) => {
              const from = stops[i].place;
              const long = stopTimes[i].minutes >= LONG_LEG_MIN && !isAirport(from) && !isAirport(s.place);
              return long ? [`${from.name} → ${s.place.name}`] : [];
            }),
            missingMeals: gaps.map((gap) => gap.meal),
            droppedCount: free.dropped.length + dropped.length,
            overTour: route.some((p) => p.inTour && times[p.id]?.leave > ((tour && tourEnd(tour)) ?? Infinity)),
          });
          const status: DayStatusType | undefined = problems.length
            ? 'error'
            : inspecting && issues.length
              ? 'warn'
              : undefined;
          if (status) statusRef.current[day.day] = status;
          else delete statusRef.current[day.day];
          // 상태는 모든 날을 따지고, 그리는 것만 고른 날로 좁힌다
          if (focusDay !== null && day.day !== focusDay) return null;

          return (
            <DroppableDay
              key={day.day}
              day={day.day}
              disabled={locked || (byKeyboard && route.length > 0)}
              className={clsx(styles.day, {
                [styles.errorDay]: status === 'error',
                [styles.warnDay]: status === 'warn',
              })}
            >
              <div className={styles.dayHead}>
                <div>
                  <span className={styles.dayLabel}>{dayName(day.day)}</span>
                  {dayDate(startDate, day.day) && <span className={styles.dayDate}>{dayDate(startDate, day.day)}</span>}
                  {locked && (
                    <span className={styles.confirmed}>
                      <Check size={12} /> 확정
                    </span>
                  )}
                  {day.theme && <span className={styles.theme}>{day.theme}</span>}
                </div>
                <span className={styles.total}>
                  {route.length === 0
                    ? tour
                      ? '자유·투어 일정'
                      : '자유 일정'
                    : [
                        sightCount && `${sightCount}곳`,
                        mealCount && `식사 ${mealCount}`,
                        checking || marked ? `다녀옴 ${visited}/${route.length}` : timeLabel,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
              </div>

              {problems.length > 0 && (
                <ul className={styles.problems} role="alert">
                  {problems.map((problem) => (
                    <li key={problem}>
                      <TriangleAlert size={14} /> {problem}
                    </li>
                  ))}
                </ul>
              )}
              {inspecting && (issues.length > 0 || problems.length === 0) && (
                <ul className={clsx(styles.issues, { [styles.clean]: !issues.length && !problems.length })}>
                  {issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                  {!issues.length && !problems.length && <li>점검에서 걸린 것이 없어요.</li>}
                </ul>
              )}

              {dayEditing && (
                <details className={styles.daySettings}>
                  <summary>
                    <SlidersHorizontal size={14} /> 하루 설정
                  </summary>
                  <div>
                    <label className={styles.dayStart}>
                      하루 시작
                      <input
                        type="time"
                        value={formatClock(dayStart).slice(-5)}
                        onChange={(e) => setDayStart(folderId, day.day, parseClock(e.target.value) ?? null)}
                      />
                    </label>
                    <label className={styles.dayStart}>
                      <input
                        type="checkbox"
                        checked={dayBreakfast?.[day.day] ?? prefs?.breakfast ?? false}
                        onChange={(e) => setDayBreakfast(folderId, day.day, e.target.checked)}
                      />
                      이날은 아침 식사 넣기
                    </label>
                  </div>
                </details>
              )}

              <TourCard
                tour={tour}
                editing={dayEditing}
                lodging={itinerary.lodging}
                city={city}
                onChange={(value) => setTour(folderId, day.day, value)}
                onAddPlace={() => setAdding({ day: day.day, inTour: true })}
                onAddCourse={() => tour && setCourse({ day: day.day, tour: tour.name })}
              />
              <UnlocatedList
                places={unlocated?.[day.day] ?? []}
                city={city}
                onRemove={dayEditing ? (name) => removeUnlocated(folderId, day.day, name) : undefined}
                onLocate={
                  dayEditing ? (resolving) => setAdding({ day: day.day, inTour: Boolean(tour), resolving }) : undefined
                }
              />

              {loadingDay === day.day && emptyLegs.length > 0 && (
                <p className={styles.estimated} role="status">
                  대중교통 시간을 불러오는 중이에요…
                </p>
              )}
              {transitNotice?.day === day.day && usesTransit && (
                <p className={styles.crowded} role="status">
                  {transitNotice.text}
                </p>
              )}

              <SortableContext items={route.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              <ol className={styles.stops}>
                {stops.map((stop, i) => {
                  const { place } = stop;
                  // 이 장소 앞에 올 빈 끼니 자리 (도착 지점 앞은 마지막 자리)
                  const before = gaps.filter(
                    (gap) => (stop.order !== null && gap.index === stop.order - 1) || (stop.key === 'end' && gap.index === visitCount),
                  );
                  const next = stops[i + 1]?.place;
                  const time = stopTimes[i];
                  const legKey = next ? transitKey(place.id, next.id) : '';
                  const autoMode = next ? autoModeOf(dayIndex, plannedStops, place, next) : mode;
                  const nextMode = next ? legMode(modeOf(dayIndex, plannedStops, place, next), place, next) : mode;
                  // 대중교통이 없어 대신 정해 준 구간
                  const fallback = mode === 'transit' && !legModes?.[legKey] && Boolean(noTransit?.[legKey]);
                  const taxi = fallback && nextMode === 'driving';
                  const legUrl = next ? buildDirectionsUrl([place, next], nextMode) : null;
                  const isAnchor = stop.order === null;
                  const done = isAnchor ? undefined : visits?.[place.id]?.done;
                  const route = next ? transitLines?.[transitKey(place.id, next.id)] : undefined;
                  // 반대 방향으로 조회해 둔 값이면 노선 순서를 뒤집는다
                  const lines = route && (route.from === place.id ? route.lines : [...route.lines].reverse());
                  const body = (
                    <>
                      <span className={clsx(styles.order, { [styles.lodgingOrder]: isAnchor })}>
                        {!isAnchor ? stop.order : isAirport(place) ? <Plane size={14} /> : <BedDouble size={14} />}
                      </span>
                      <div className={clsx(styles.stopInfo, { [styles.skipped]: done === 'skipped' })}>
                        {isAirport(place) ? (
                          <span className={styles.stopName}>{place.name}</span>
                        ) : (
                          <PlaceLinks place={place} city={city} className={styles.stopName} />
                        )}
                        <span className={styles.stopCategory}>{stop.label}</span>
                        {!isAnchor && place.slot && (
                          <span className={clsx(styles.slot, { [styles.mealSlot]: isMeal(place.slot) })}>
                            {isMeal(place.slot) && <Utensils size={11} />}
                            {SLOT_LABELS[place.slot]}
                          </span>
                        )}
                        {done && (
                          <span className={clsx(styles.doneBadge, { [styles.skippedBadge]: done === 'skipped' })}>
                            {done === 'visited' ? <Check size={11} /> : <X size={11} />}
                            {done === 'visited' ? '다녀옴' : '안 감'}
                          </span>
                        )}
                        {!isAnchor && place.note && <span className={styles.stopNote}>{place.note}</span>}
                        {dayEditing && stop.key === 'end' && !isAirport(place) && times.end && lastVisit && (
                          <span className={styles.arrival}>
                            도착 시각 바꾸기
                            <TimeInput
                              label="숙소 도착 시각"
                              value={formatClock(times.end.arrive).slice(-5)}
                              onChange={(value) => {
                                const target = parseClock(value);
                                if (target === undefined) return;
                                const leave = leaveForArrival(times[lastVisit.key], times.end.arrive, target);
                                setVisit(folderId, lastVisit.place.id, { leave, stay: undefined });
                              }}
                            />
                          </span>
                        )}
                        {isAnchor && times[stop.key] && (
                          <span className={styles.anchorTime}>
                            {formatClock(times[stop.key].arrive)} {stop.key === 'start' ? '출발' : '도착 예정'}
                          </span>
                        )}
                        {!isAnchor && times[stop.key] && (
                          <StopTime
                            name={place.name}
                            time={times[stop.key]}
                            visit={visits?.[place.id]}
                            onChange={dayEditing ? (patch) => setVisit(folderId, place.id, patch) : undefined}
                          />
                        )}
                        {dayEditing && !isAnchor && (
                          <Alternatives
                            label={isMeal(place.slot) ? `다른 ${SLOT_LABELS[place.slot]} 식당` : `다른 ${place.category}`}
                            places={alternativesFor(spares, place)}
                            city={city}
                            from={place}
                            onSwap={(other) => swapPlace(folderId, place.id, other, day.day)}
                            // 식당은 한 끼에 한 곳이라 바꾸기만 한다
                            onAdd={
                              isMeal(place.slot)
                                ? undefined
                                : (other) => addPlaceToDay(folderId, other, day.day, undefined, place.id, place.inTour)
                            }
                          />
                        )}
                        {dayEditing && !isAnchor && isMeal(place.slot) && (
                          <button
                            type="button"
                            className={styles.addToDay}
                            onClick={() => setAdding({ day: day.day, meal: place.slot as MealType, swapId: place.id })}
                          >
                            <MapPin size={13} /> 내 위치 근처에서 바꾸기
                          </button>
                        )}
                        {checking && !isAnchor && (
                          <span className={styles.checkRow} role="group" aria-label={`${place.name} 방문 여부`}>
                            {(['visited', 'skipped'] as const).map((value) => (
                              <button
                                key={value}
                                type="button"
                                aria-pressed={done === value}
                                className={clsx({ [styles.checkOn]: done === value && value === 'visited', [styles.skipOn]: done === value && value === 'skipped' })}
                                onClick={() => setVisit(folderId, place.id, { done: done === value ? undefined : value })}
                              >
                                {value === 'visited' ? <Check size={15} /> : <X size={15} />}
                                {value === 'visited' ? '갔어요' : '안 갔어요'}
                              </button>
                            ))}
                          </span>
                        )}
                        {dayEditing && !isAnchor && (
                          <span className={styles.stopActions}>
                            <PlaceActions folderId={folderId} place={place} fixable />
                            <MoveMenu
                              placeId={place.id}
                              name={place.name}
                              day={day.day}
                              index={(stop.order ?? 1) - 1}
                              count={visitCount}
                              days={dayNumbers}
                              onMove={(toDay, toIndex) => movePlaceInPlan(folderId, place.id, toDay, toIndex)}
                            />
                          </span>
                        )}
                      </div>
                      {next && (
                        <div className={styles.leg}>
                          <span>
                            {fallback && '대중교통 없음 · '}
                            {taxi ? '택시 추천' : MODE_LABEL[time.mode]} {time.source === 'walk' || time.source === 'estimate' ? '약 ' : ''}
                            {formatDuration(time.minutes * 60)}
                            {time.mode !== 'transit' &&
                              (time.route
                                ? ` · ${formatKm(time.route.distanceM / 1000)}`
                                : ` · 직선 ${formatKm(straightKm[i] ?? 0)}`)}
                          </span>
                          {dayEditing && (
                            <>
                              <select
                                className={styles.legMode}
                                aria-label={`${place.name}에서 ${next.name}까지 이동 수단`}
                                value={nextMode}
                                onChange={(e) => {
                                  const value = e.target.value as TravelModeType;
                                  // 여행 기본값과 같으면 따로 두지 않고 기본값을 따라가게 한다
                                  setLegMode(folderId, legKey, value === autoMode ? null : value);
                                }}
                              >
                                {MODE_OPTIONS.filter(
                                  // 공항을 오가는 길은 걸을 수 없다
                                  (o) => o.value !== 'walking' || !(isAirport(place) || isAirport(next)),
                                ).map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.value === 'driving' && autoMode === 'driving' && noTransit?.[legKey] ? '택시' : o.label}
                                  </option>
                                ))}
                              </select>
                              <TransitInput
                                key={`${nextMode}:${legKey}`}
                                minutes={
                                  nextMode === 'transit' ? transitMinutes?.[legKey] : legMinutes?.[`${nextMode}:${legKey}`]
                                }
                                label={`${place.name}에서 ${next.name}까지 ${MODE_LABEL[nextMode]} 시간`}
                                onChange={(minutes) =>
                                  nextMode === 'transit'
                                    ? setTransitMinutes(folderId, legKey, minutes)
                                    : setLegMinutes(folderId, `${nextMode}:${legKey}`, minutes)
                                }
                              />
                            </>
                          )}
                          {legUrl && (
                            <a
                              className={styles.legLink}
                              href={legUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${place.name}에서 ${next.name}까지 길찾기`}
                            >
                              길찾기
                            </a>
                          )}
                          {nextMode === 'transit' && lines && (
                            <span className={styles.lines}>{lines.length ? lines.join(' → ') : '걸어서 이동'}</span>
                          )}
                        </div>
                      )}
                    </>
                  );
                  return (
                    <Fragment key={stop.key}>
                      {before.map((gap) => mealGap(day.day, gap.meal, times[`gap-${gap.meal}`], dayEditing))}
                      {stop.order === null ? (
                        <li className={styles.stop}>{body}</li>
                      ) : (
                        <SortableStop
                          id={place.id}
                          name={place.name}
                          day={day.day}
                          index={stop.order - 1}
                          disabled={!dayEditing}
                          className={clsx({
                            [styles.mealStop]: isMeal(place.slot),
                            [styles.tourStop]: tour && place.inTour,
                          })}
                        >
                          {body}
                        </SortableStop>
                      )}
                    </Fragment>
                  );
                })}
                {/* 앞의 장소가 끝이거나 장소가 없는 날의 남은 끼니 */}
                {gaps
                  .filter((gap) => gap.index === visitCount && !stops.some((s) => s.key === 'end'))
                  .map((gap) => mealGap(day.day, gap.meal, times[`gap-${gap.meal}`], dayEditing))}
              </ol>
              </SortableContext>

              {canEdit &&
                (locked ? (
                  <button
                    type="button"
                    className={styles.confirmButton}
                    onClick={() => setConfirmed(folderId, confirmed.filter((d) => d !== day.day))}
                  >
                    확정 해제
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.confirmButton}
                    disabled={problems.length > 0}
                    onClick={() => setConfirmed(folderId, [...confirmed, day.day])}
                  >
                    <Check size={14} /> {problems.length > 0 ? '문제를 풀어야 확정할 수 있어요' : '이 날 확정'}
                  </button>
                ))}

              {[
                { title: '직접 입력한 일정과 겹쳐 뺐어요', list: free.dropped },
                { title: '비행기 시간에 맞추려고 뺐어요', list: dropped },
              ]
                .filter(({ list }) => list.length > 0)
                .map(({ title, list }) => (
                  <div key={title} className={styles.dropped} role="status">
                    <p>{title}</p>
                    <ul>
                      {list.map((place) => (
                        <li key={place.id}>
                          <span>{place.name}</span>
                          {dayEditing && (
                            <MoveMenu
                              placeId={place.id}
                              name={place.name}
                              day={day.day}
                              index={planned.indexOf(place)}
                              count={planned.length}
                              days={dayNumbers}
                              onMove={(toDay, toIndex) => movePlaceInPlan(folderId, place.id, toDay, toIndex)}
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              {endPlace && endTime && (
                <p className={clsx(styles.dayEnd, { [styles.late]: late })}>
                  {isAirport(endPlace) ? '공항' : '숙소'} 도착 예정{' '}
                  <strong>
                    {formatClock(endTime.arrive)}
                  </strong>
                  {late && ' · 비행기 시간(2시간 전)보다 늦어요'}
                </p>
              )}
              {!endPlace && route.length > 0 && (
                <p className={styles.dayEnd}>
                  마지막 일정 끝{' '}
                  <strong>
                    {formatClock(Math.max(dayStart, ...Object.values(times).map((t) => t.leave)))}
                  </strong>
                </p>
              )}
              {estimated && <p className={styles.estimated}>'약'으로 표시한 이동 시간은 직선 거리로 어림했어요.</p>}

              {dayEditing && (
                <button type="button" className={styles.addToDay} onClick={() => setAdding({ day: day.day })}>
                  <Plus size={15} /> 일정 추가
                </button>
              )}

              {day.tips && day.tips.length > 0 && (
                <ul className={styles.tips}>
                  {day.tips.map((tip) => (
                    <li key={tip}>
                      <Lightbulb size={14} /> {tip}
                    </li>
                  ))}
                </ul>
              )}

              {mapUrl && (
                <a className={styles.mapLink} href={mapUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} /> 하루 전체 경로 구글 지도로 보기
                  {hasDrivingLeg && ' (공항 구간 제외)'}
                  {mapStops.length > MAX_WAYPOINTS + 2 && ` (경유지 ${MAX_WAYPOINTS}곳까지)`}
                </a>
              )}
            </DroppableDay>
          );
        })}
      </ol>
        <DragOverlay>
          {draggingId && <div className={styles.dragChip}>{nameOf(draggingId)}</div>}
        </DragOverlay>
      </DndContext>
      <p className={styles.note}>
        길찾기 링크를 누르면 출발지·도착지가 채워진 채로 구글 지도(앱이 있으면 앱)가 열려요.
        {routedModes.some((m) => itinerary.travel?.[m]) && ' 이동 시간 © openrouteservice.org · OpenStreetMap'}
        {usesTransit && (
          <>
            {' 대중교통 데이터 '}
            <a href="https://transitous.org/sources/" target="_blank" rel="noopener noreferrer">
              Transitous 출처
            </a>
            {' · © OpenStreetMap'}
          </>
        )}
      </p>
      {course && editing && (
        <CourseDialog folderId={folderId} day={course.day} tour={course.tour} onClose={() => setCourse(null)} />
      )}
      {adding && editing && (
        <AddToDayDialog
          folderId={folderId}
          day={adding.day}
          meal={adding.meal}
          swapId={adding.swapId}
          inTour={adding.inTour}
          resolving={adding.resolving}
          onClose={() => setAdding(null)} />
      )}
    </div>
  );
}
