import { PlaneLanding, PlaneTakeoff } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { flightProblem } from '../../lib/trip';
import { useCanEdit, usePlaceStore } from '../../store/usePlaceStore';
import type { TripInfo } from '../../types';
import styles from './style.module.scss';

interface FlightCardProps {
  folderId: string;
  trip: TripInfo;
}

/** 항공편 시각(선택). 넣으면 첫날·마지막 날 장소 수를 줄여 짠다 */
export function FlightCard({ folderId, trip }: FlightCardProps) {
  const setTrip = usePlaceStore((s) => s.setTrip);
  const canEdit = useCanEdit(folderId);
  const origin = findAirport(trip.originCode)?.city ?? trip.originCode;
  const destination = findAirport(trip.destinationCode)?.city ?? trip.destinationCode;

  // 가는 편 도착일과 오는 편 출발일은 여행 기간이라, 여기서는 고치지 않는다(고치면 일정을 새로 짜야 한다)
  const legs = [
    {
      title: '가는 편',
      Icon: PlaneLanding,
      route: `${origin} → ${destination}`,
      depart: { date: 'outboundDepartDate', time: 'outboundDepartTime', fixed: false },
      arrive: { date: 'startDate', time: 'arrivalTime', fixed: true },
      flightKey: 'outboundFlight',
    },
    {
      title: '오는 편',
      Icon: PlaneTakeoff,
      route: `${destination} → ${origin}`,
      depart: { date: 'endDate', time: 'departureTime', fixed: true },
      arrive: { date: 'returnArriveDate', time: 'returnArriveTime', fixed: false },
      flightKey: 'returnFlight',
    },
  ] as const;

  const field = (label: string, key: keyof TripInfo, type: 'date' | 'time', disabled: boolean) => (
    <label>
      <span>{label}</span>
      <input type={type} disabled={disabled} value={trip[key] ?? ''} onChange={(e) => setTrip(folderId, { ...trip, [key]: e.target.value })} />
    </label>
  );

  return (
    <div className={styles.wrap}>
      <h3>항공편</h3>
      <ul className={styles.list}>
        {legs.map(({ title, Icon, route, depart, arrive, flightKey }) => (
          <li key={title} className={styles.row}>
            <div className={styles.title}>
              <Icon size={18} />
              <span>
                {title} <small>{route}</small>
              </span>
            </div>
            {field('출발 날짜', depart.date, 'date', !canEdit || depart.fixed)}
            {field('출발 시각', depart.time, 'time', !canEdit)}
            {field('도착 날짜', arrive.date, 'date', !canEdit || arrive.fixed)}
            {field('도착 시각', arrive.time, 'time', !canEdit)}
            <label className={styles.flight}>
              <span>편명 (선택)</span>
              <input
                placeholder="예: KE703"
                maxLength={10}
                disabled={!canEdit}
                value={trip[flightKey] ?? ''}
                onChange={(e) => setTrip(folderId, { ...trip, [flightKey]: e.target.value })}
              />
            </label>
          </li>
        ))}
      </ul>
      {flightProblem(trip) && <p className={styles.note}>{flightProblem(trip)}</p>}
      <p className={styles.note}>
        각 공항의 현지 시각으로 넣어 주세요. 도착 1시간 30분 뒤부터, 출발 3시간 전까지를 돌아볼 수 있는 시간으로 봐요.
        흐리게 보이는 날짜는 위의 [구간·날짜 수정]에서 바꿀 수 있어요.
      </p>
    </div>
  );
}
