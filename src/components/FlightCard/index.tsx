import { useState } from 'react';
import { Plane, PlaneLanding, PlaneTakeoff } from 'lucide-react';
import { findAirport } from '../../lib/airports';
import { arrivalDate, autoArrival, cleanFlightNo, dayOffset, flightDate } from '../../lib/flight';
import { flightProblem } from '../../lib/trip';
import { useCanEdit, usePlaceStore } from '../../store/usePlaceStore';
import type { TripInfo } from '../../types';
import { TimeInput } from '../TimeInput';
import styles from './style.module.scss';

interface FlightCardProps {
  folderId: string;
  trip: TripInfo;
}

/** 항공편 시각(선택). 넣으면 첫날·마지막 날 장소 수를 줄여 짠다 */
export function FlightCard({ folderId, trip }: FlightCardProps) {
  const setTrip = usePlaceStore((s) => s.setTrip);
  const canEdit = useCanEdit(folderId);
  // 시각이 비어 있는 편은 처음부터 입력칸을 펼쳐 둔다. 다 채운 뒤에 저절로 접히지는 않는다
  const [opened, setOpened] = useState<Record<string, boolean>>(() => ({
    '가는 편': !(trip.outboundDepartTime && trip.arrivalTime),
    '오는 편': !(trip.departureTime && trip.returnArriveTime),
  }));
  const origin = findAirport(trip.originCode)?.city ?? trip.originCode;
  const destination = findAirport(trip.destinationCode)?.city ?? trip.destinationCode;

  // 가는 편 도착일과 오는 편 출발일은 여행 기간이라, 여기서는 고치지 않는다(고치면 일정을 새로 짜야 한다)
  const legs = [
    {
      title: '가는 편',
      Icon: PlaneTakeoff,
      from: { code: trip.originCode, city: origin, name: findAirport(trip.originCode)?.name },
      to: { code: trip.destinationCode, city: destination, name: findAirport(trip.destinationCode)?.name },
      depart: { date: 'outboundDepartDate', time: 'outboundDepartTime', fixed: false },
      arrive: { date: 'startDate', time: 'arrivalTime', fixed: true },
      flightKey: 'outboundFlight',
    },
    {
      title: '오는 편',
      Icon: PlaneLanding,
      from: { code: trip.destinationCode, city: destination, name: findAirport(trip.destinationCode)?.name },
      to: { code: trip.originCode, city: origin, name: findAirport(trip.originCode)?.name },
      depart: { date: 'endDate', time: 'departureTime', fixed: true },
      arrive: { date: 'returnArriveDate', time: 'returnArriveTime', fixed: false },
      flightKey: 'returnFlight',
    },
  ] as const;

  // 오는 편 도착 날짜는 자동으로 따라간다. 여행 기간(가는 편 도착일, 오는 편 출발일)은 여기서 바꾸지 않는다
  const change = (patch: Partial<TripInfo>) => {
    const next = autoArrival(trip, patch);
    setTrip(folderId, { ...next, startDate: trip.startDate, endDate: trip.endDate });
  };

  // 가는 편 출발 일시로 계산한 도착일이 여행 첫날과 다르면 알려 준다
  const expectedStart = arrivalDate(
    findAirport(trip.originCode),
    findAirport(trip.destinationCode),
    trip.outboundDepartDate ?? '',
    trip.outboundDepartTime ?? '',
    trip.arrivalTime ?? '',
  );

  const applyStart = () => {
    if (!window.confirm(`여행 첫날을 ${expectedStart}로 바꿀까요? 날짜가 바뀌면 일정을 새로 짜야 해요.`)) return;
    const endDate = trip.endDate < expectedStart ? expectedStart : trip.endDate;
    setTrip(folderId, { ...trip, startDate: expectedStart, endDate });
  };

  const dateField = (label: string, key: keyof TripInfo, disabled: boolean) => (
    <label>
      <span>{label}</span>
      <input type="date" disabled={disabled} value={trip[key] ?? ''} onChange={(e) => change({ [key]: e.target.value })} />
    </label>
  );

  const timeField = (label: string, key: keyof TripInfo) => (
    <div className={styles.time}>
      <span>{label}</span>
      <TimeInput label={label} disabled={!canEdit} value={trip[key] ?? ''} onChange={(time) => change({ [key]: time })} />
    </div>
  );

  return (
    <div className={styles.wrap}>
      <h3>항공편</h3>
      <ul className={styles.list}>
        {legs.map(({ title, Icon, from, to, depart, arrive, flightKey }) => {
          const open = canEdit && opened[title];
          const offset = dayOffset(trip[depart.date], trip[arrive.date]);
          return (
            <li key={title} className={styles.row}>
              <div className={styles.title}>
                <Icon size={18} />
                <span>
                  {title}
                  {trip[flightKey] && <small> · {trip[flightKey]}</small>}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    className={styles.toggle}
                    aria-expanded={open}
                    aria-label={`${title} ${open ? '입력 닫기' : '수정'}`}
                    onClick={() => setOpened({ ...opened, [title]: !open })}
                  >
                    {open ? '닫기' : '수정'}
                  </button>
                )}
              </div>

              {/* 항공권처럼 출발과 도착을 한 줄에 둔다 */}
              <div className={styles.ticket}>
                <div>
                  <strong>{trip[depart.time] || '--:--'}</strong>
                  <span>
                    {from.code} {from.city}
                  </span>
                  {from.name && <span>{from.name}</span>}
                  <span>{flightDate(trip[depart.date]) || '날짜 미정'}</span>
                </div>
                <div className={styles.path} aria-hidden="true">
                  <Plane size={16} />
                </div>
                <div>
                  <strong>
                    {trip[arrive.time] || '--:--'}
                    {offset !== 0 && (
                      <sup title={`${Math.abs(offset)}일 ${offset > 0 ? '뒤' : '앞'} 도착`}>
                        {offset > 0 ? `+${offset}` : offset}일
                      </sup>
                    )}
                  </strong>
                  <span>
                    {to.code} {to.city}
                  </span>
                  {to.name && <span>{to.name}</span>}
                  <span>{flightDate(trip[arrive.date]) || '날짜 미정'}</span>
                </div>
              </div>

              {open && (
                <div className={styles.fields}>
                  {dateField('출발 날짜', depart.date, depart.fixed)}
                  {timeField('출발 시각', depart.time)}
                  {dateField(arrive.fixed ? '도착 날짜 (여행 첫날)' : '도착 날짜 (자동)', arrive.date, arrive.fixed)}
                  {timeField('도착 시각', arrive.time)}
                  <label className={styles.flight}>
                    <span>편명 (선택)</span>
                    <input
                      placeholder="예: KE703"
                      maxLength={10}
                      value={trip[flightKey] ?? ''}
                      autoCapitalize="characters"
                      onChange={(e) => setTrip(folderId, { ...trip, [flightKey]: cleanFlightNo(e.target.value) })}
                    />
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {canEdit && expectedStart && expectedStart !== trip.startDate && (
        <p className={styles.note}>
          입력한 시각으로는 도착일이 {expectedStart}예요.{' '}
          <button type="button" className={styles.apply} onClick={applyStart}>
            여행 첫날 바꾸기
          </button>
        </p>
      )}
      {flightProblem(trip) && <p className={styles.note}>{flightProblem(trip)}</p>}
      <p className={styles.note}>
        각 공항의 현지 시각으로 넣어 주세요. 도착 1시간 30분 뒤부터, 출발 3시간 전까지를 돌아볼 수 있는 시간으로 봐요.
        점선으로 잠긴 날짜는 위의 [구간·날짜 수정]에서 바꿀 수 있어요.
      </p>
    </div>
  );
}
