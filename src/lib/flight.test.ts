import { describe, expect, it } from 'vitest';
import { arrivalDate, autoArrival, cleanFlightNo, dayOffset, flightDate, meridiemTime, toTime } from './flight';

const icn = { lat: 37.46, lng: 126.44 };
const cts = { lat: 42.78, lng: 141.69 };
const lax = { lat: 33.94, lng: -118.41 };

describe('arrivalDate', () => {
  it('가까운 노선은 같은 날 도착한다', () => {
    expect(arrivalDate(icn, cts, '2026-12-19', '14:35', '17:05')).toBe('2026-12-19');
  });

  it('밤에 떠나 새벽에 도착하면 다음 날', () => {
    expect(arrivalDate(cts, icn, '2026-12-31', '23:30', '02:40')).toBe('2027-01-01');
  });

  it('날짜 변경선을 넘으면 도착 시각이 더 일러도 같은 날, 돌아올 때는 이틀 뒤', () => {
    expect(arrivalDate(icn, lax, '2026-12-19', '14:00', '09:00')).toBe('2026-12-19');
    expect(arrivalDate(lax, icn, '2026-12-19', '23:00', '04:30')).toBe('2026-12-21');
  });

  it('공항을 모르면 도착 시각이 이를 때만 다음 날', () => {
    expect(arrivalDate(undefined, undefined, '2026-12-19', '23:00', '01:00')).toBe('2026-12-20');
  });

  it('값이 모자라면 빈 문자열', () => {
    expect(arrivalDate(icn, cts, '2026-12-19', '', '17:05')).toBe('');
    expect(arrivalDate(icn, cts, '', '14:35', '17:05')).toBe('');
  });
});

describe('autoArrival', () => {
  const base = {
    originCode: 'ICN',
    destinationCode: 'CTS',
    startDate: '',
    endDate: '',
    outboundDepartDate: '',
    outboundDepartTime: '',
    arrivalTime: '',
    departureTime: '',
    returnArriveDate: '',
    returnArriveTime: '',
  };

  it('출발 날짜를 넣으면 도착 날짜를 채운다', () => {
    expect(autoArrival(base, { outboundDepartDate: '2026-12-19' }).startDate).toBe('2026-12-19');
    expect(autoArrival(base, { endDate: '2026-12-22' }).returnArriveDate).toBe('2026-12-22');
  });

  it('시각이 들어오면 다시 계산하고, 오는 날이 가는 날보다 앞서지 않게 한다', () => {
    const filled = { ...base, outboundDepartDate: '2026-12-19', startDate: '2026-12-19', endDate: '2026-12-19', outboundDepartTime: '23:00' };
    const next = autoArrival(filled, { arrivalTime: '02:00' });
    expect(next.startDate).toBe('2026-12-20');
    expect(next.endDate).toBe('2026-12-20');
  });

  it('도착 날짜를 직접 고치면 그대로 둔다', () => {
    const filled = { ...base, outboundDepartDate: '2026-12-19', startDate: '2026-12-19' };
    expect(autoArrival(filled, { startDate: '2026-12-20' }).startDate).toBe('2026-12-20');
  });
});

describe('toTime', () => {
  it('숫자를 24시간 시각으로 바꾼다', () => {
    expect(toTime('1435')).toBe('14:35');
    expect(toTime('935')).toBe('09:35');
    expect(toTime('7')).toBe('07:00');
    expect(toTime('2460')).toBe('');
    expect(toTime('')).toBe('');
  });
});

describe('meridiemTime', () => {
  it('오전·오후로 읽어 준다', () => {
    expect(meridiemTime('00:05')).toBe('오전 12:05');
    expect(meridiemTime('14:35')).toBe('오후 2:35');
    expect(meridiemTime('')).toBe('');
  });
});

describe('cleanFlightNo', () => {
  it('대문자 영문과 숫자만 남긴다', () => {
    expect(cleanFlightNo('ze 623')).toBe('ZE623');
    expect(cleanFlightNo('ㅋㅔ703-')).toBe('703');
  });
});

describe('flightDate', () => {
  it('월·일과 요일로 적는다', () => {
    expect(flightDate('2026-12-19')).toBe('12월 19일 (토)');
    expect(flightDate('')).toBe('');
    expect(flightDate(undefined)).toBe('');
  });
});

describe('dayOffset', () => {
  it('도착이 출발보다 며칠 뒤인지 센다. 모르면 0', () => {
    expect(dayOffset('2026-12-31', '2027-01-01')).toBe(1);
    expect(dayOffset('2026-12-19', '2026-12-19')).toBe(0);
    expect(dayOffset('2026-12-19', '2026-12-18')).toBe(-1);
    expect(dayOffset('', '2026-12-18')).toBe(0);
  });
});
