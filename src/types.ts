import type { SlotType } from './lib/slots';

export interface Place {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  address?: string;
  /** 표시 이름(name)이 한국어·영어로 바뀐 경우의 현지어 원래 이름 */
  localName?: string;
  /** 별칭을 붙인 경우(지금은 숙소만)의 원래 이름. 외부 검색은 이 이름으로 한다 */
  officialName?: string;
  /** 사용자가 직접 넣거나 다른 날로 옮긴 곳. 비행기 시간에 맞출 때 자동으로 빼지 않는다 */
  byHand?: boolean;
  /** 직접 입력한 자유·투어 일정 안에 넣은 곳 */
  inTour?: boolean;
  /** 다시 추천받아도 지금 날에 둔다 */
  fixedDay?: boolean;
  /** false면 AI가 골라 넣은 곳이라 다시 추천 때 바뀔 수 있다. 없거나 true면 꼭 가는 곳 */
  pinned?: boolean;
  /** AI가 추천한 이유 한 줄 */
  note?: string;
  /** 어울리는 시간대. 있으면 방문 순서와 날짜 배분에 반영한다 */
  slot?: SlotType;
}

export interface ItineraryDay {
  day: number;
  placeIds: string[];
  /** 앞 장소 → 다음 장소 직선 거리(km). 길이는 placeIds.length - 1 */
  legKm: number[];
  /** 그날 시작점·끝점. 여행 정보가 있는 일정에만 있다(공항 또는 숙소) */
  start?: Place;
  end?: Place;
  /** 시작점(숙소·공항) → 첫 장소 직선 거리(km). 시작점이 있을 때만 */
  fromLodgingKm?: number;
  /** 마지막 장소 → 끝점(숙소·공항) 직선 거리(km). 끝점이 있을 때만 */
  toLodgingKm?: number;
  /** 하루 총 직선 거리 (시작·끝 구간 포함) */
  totalKm: number;
  theme?: string;
  tips?: string[];
}

export type ItinerarySourceType = 'local' | 'ai';

/** 실제 이동 시간을 받을 수 있는 이동 수단 (대중교통은 지원 안 함) */
export type RoutedModeType = 'walking' | 'driving';

export interface TravelLeg {
  durationSec: number;
  distanceM: number;
}

/** 일자별 구간 이동 정보. 경로를 못 찾은 날은 null */
export type DayTravelType = TravelLeg[] | null;

/** 하루 도로 경로 선 [위도, 경도] 목록. 못 받은 날은 null */
export type DayRoutePathType = [number, number][] | null;

export interface Itinerary {
  dayCount: number;
  days: ItineraryDay[];
  source: ItinerarySourceType;
  summary?: string;
  createdAt: number;
  /** 손으로 옮긴 일정. 장소가 바뀌어도 순서를 유지한다 */
  manual?: boolean;
  /** 일정을 만들 때 쓴 숙소. 있으면 매일 숙소 왕복이고, 이동 시간 구간도 숙소 → … → 숙소 순서 */
  lodging?: Place;
  /** 이동 수단별 실제 이동 시간 (받아 온 것만) */
  travel?: Partial<Record<RoutedModeType, DayTravelType[]>>;
  /** 이동 수단별 도로 경로 선 (받아 온 것만) */
  routePaths?: Partial<Record<RoutedModeType, DayRoutePathType[]>>;
}

/** 항공편 시각은 시차 계산 없이 입력한 현지 시각 그대로 쓴다 */
export interface TripInfo {
  originCode: string;
  destinationCode: string;
  /** 현지 도착일 YYYY-MM-DD */
  startDate: string;
  /** 현지 출발일 YYYY-MM-DD */
  endDate: string;
  /** 가는 편 출발일·시각 (출발지 현지) */
  outboundDepartDate?: string;
  outboundDepartTime?: string;
  /** 오는 편 도착일·시각 (돌아온 곳 현지) */
  returnArriveDate?: string;
  returnArriveTime?: string;
  /** 가는 편 도착 시각 HH:mm */
  arrivalTime?: string;
  /** 오는 편 출발 시각 HH:mm */
  departureTime?: string;
  outboundFlight?: string;
  returnFlight?: string;
}

export type PaceType = 'relaxed' | 'normal' | 'packed';

/** 여행을 짜기 전에 물어보는 취향 */
export interface TripPrefs {
  breakfast: boolean;
  pace: PaceType;
  /** 하루에 둘러볼 장소 수(식사 제외) */
  perDay: number;
  interests: string[];
  companion?: string;
  /** 하루를 시작하는 시각(분) */
  startAt?: number;
  /** hotspot이면 유명 맛집을 찾아가고, easy면 동선에 있는 곳에서 */
  food?: 'hotspot' | 'easy';
  /** little이면 걷는 걸 줄인다 */
  walk?: 'much' | 'little';
  /** 대중교통이 없을 때 걸을 수 있는 시간(분). 넘으면 택시를 권한다 */
  walkLimit?: number;
  /** 못 먹는 음식·알레르기 (ALLERGENS 중에서 고른 이름) */
  avoid?: string[];
}

/** 여행 중에 기록하는 값. 시각은 0시부터의 분 */
export interface VisitType {
  /** 머문 시간(분) */
  stay?: number;
  /** 그곳에서 나온 시각. stay보다 앞선다 */
  leave?: number;
  done?: 'visited' | 'skipped';
}

/** 직접 적어 넣는 일일 투어 */
export interface TourType {
  name: string;
  /** 만나는 시각·끝나는 시각 HH:mm */
  start: string;
  end: string;
  meet?: string;
  note?: string;
  /** 투어는 안에 넣은 곳을 차량으로 다닌다. 없으면 투어 */
  kind?: 'tour' | 'free';
  /** 투어에 포함된 식사 */
  meals: ('breakfast' | 'lunch' | 'dinner')[];
}

/** 이름만 알고 지도에서 위치를 확인하지 못한 곳 */
export interface UnlocatedType {
  name: string;
  /** 지도에서 검색할 때 쓰는 현지 표기 */
  localName?: string;
}

/** 여행이 끝난 뒤 남기는 평가. 사진이 없으면 '' */
export interface ReviewType {
  /** 별점 1~5 */
  rating: number;
  text: string;
  photo: string;
}

export interface Folder {
  /** 혼자 간 여행의 내 평가. 함께 짠 여행은 평가 문서에 따로 둔다 */
  review?: ReviewType;
  /** 일차(1부터)별로 위치 없이 이름만 적어 둔 곳 */
  unlocated?: Record<number, UnlocatedType[]>;
  /** 일차(1부터)별 일일 투어 */
  tours?: Record<number, TourType>;
  /** 확정한 일차 */
  confirmed?: number[];
  /** 이번 여행의 best cut. 줄여서 담은 data URL */
  photo?: string;
  id: string;
  name: string;
  country: string;
  places: Place[];
  /** 여행 구간·날짜 (이전에 만든 폴더에는 없을 수 있음) */
  trip?: TripInfo;
  /** AI 초안에 쓰는 여행 컨셉 */
  concept?: string;
  prefs?: TripPrefs;
  /** 장소 id별 방문 기록 */
  visits?: Record<string, VisitType>;
  /** 일자별로 바꾼 아침 식사 여부. 없으면 취향을 따른다 */
  dayBreakfast?: Record<number, boolean>;
  /** 일자별로 바꾼 하루 시작 시각(분) */
  dayStarts?: Record<number, number>;
  /** 사용자가 넣은 구간별 대중교통 시간(분). 키는 transitKey(장소, 장소) */
  transitMinutes?: Record<string, number>;
  /** 자동으로 불러온 구간의 노선. from은 조회할 때의 출발 장소 id */
  transitLines?: Record<string, { from: string; lines: string[] }>;
  /** 여행 기본값과 다른 이동 수단을 고른 구간. 키는 transitKey(장소, 장소) */
  legModes?: Record<string, 'walking' | 'transit' | 'driving'>;
  /** 직접 넣은 도보·차량 시간(분). 키는 `이동수단:transitKey` */
  legMinutes?: Record<string, number>;
  /** 대중교통이 없다고 확인한 구간. 키는 transitKey(장소, 장소) */
  noTransit?: Record<string, boolean>;
  /** 여행 중에 바꾼 도보 기준(분). 없으면 취향을 따른다 */
  walkLimit?: number;
  /** AI가 함께 준 예비 후보 */
  spares?: Place[];
  /** 뺀 곳. 다시 추천하지 않는다 */
  excluded?: Place[];
  /** 숙소. 매일 출발·도착점 (이전 저장 데이터에는 없을 수 있음) */
  lodging?: Place | null;
  /** 마지막으로 만든 일정. 장소·숙소가 바뀌면 null로 무효화 */
  itinerary: Itinerary | null;
}
