import type { TripPrefs } from '../types';

export const DEFAULT_PREFS: TripPrefs = { breakfast: false, pace: 'normal', perDay: 3, interests: [] };

/** 못 먹는 음식 고르기 목록. api/restaurants.ts가 같은 이름으로 식당 종류를 거른다 */
export const ALLERGENS = [
  '갑각류',
  '조개류',
  '생선',
  '땅콩',
  '견과류',
  '계란',
  '우유·유제품',
  '밀(글루텐)',
  '대두',
  '돼지고기',
  '소고기',
] as const;

export interface QuestionType {
  id: string;
  title: string;
  /** 있으면 여러 개를 고르는 질문. 고른 이름이 prefs.avoid에 담긴다 */
  choices?: readonly string[];
  options: { label: string; hint?: string; patch: Partial<TripPrefs> }[];
  /** 지금 답이 이 선택지인지 */
  picked: (prefs: TripPrefs, patch: Partial<TripPrefs>) => boolean;
}

const same = (prefs: TripPrefs, patch: Partial<TripPrefs>) =>
  Object.entries(patch).every(([key, value]) => String(prefs[key as keyof TripPrefs]) === String(value));

/** 일정 짜기 직전에 묻는 질문. 선택지는 2~4개 */
export const QUESTIONS: QuestionType[] = [
  {
    id: 'breakfast',
    title: '아침은 드시는 편인가요?',
    options: [
      { label: '네, 챙겨 먹어요', hint: '아침 식당도 넣어요', patch: { breakfast: true } },
      { label: '아니요, 거르는 편이에요', hint: '점심부터 넣어요', patch: { breakfast: false } },
    ],
    picked: same,
  },
  {
    id: 'startAt',
    title: '여행지에서 하루를 언제 시작하나요?',
    options: [
      { label: '일찍', hint: '8시쯤', patch: { startAt: 480 } },
      { label: '적당히', hint: '9시 30분쯤', patch: { startAt: 570 } },
      { label: '느긋하게', hint: '11시쯤', patch: { startAt: 660 } },
    ],
    picked: same,
  },
  {
    id: 'pace',
    title: '하루에 몇 곳을 둘러볼까요? (식사 빼고)',
    options: [
      { label: '2곳', hint: '여유롭게', patch: { pace: 'relaxed', perDay: 2 } },
      { label: '3곳', hint: '적당히', patch: { pace: 'normal', perDay: 3 } },
      { label: '4곳', hint: '알차게', patch: { pace: 'packed', perDay: 4 } },
      { label: '5곳', hint: '최대한 많이', patch: { pace: 'packed', perDay: 5 } },
    ],
    picked: (prefs, patch) => prefs.perDay === patch.perDay,
  },
  {
    id: 'interests',
    title: '이번 여행에서 가장 하고 싶은 건?',
    options: [
      { label: '경치·자연', patch: { interests: ['경치', '자연'] } },
      { label: '맛집·카페', patch: { interests: ['맛집', '카페'] } },
      { label: '역사·문화·전시', patch: { interests: ['역사', '문화', '전시'] } },
      { label: '쇼핑·놀거리', patch: { interests: ['쇼핑', '액티비티'] } },
    ],
    picked: same,
  },
  {
    id: 'food',
    title: '식사는 어떻게 할까요?',
    options: [
      { label: '유명한 맛집을 찾아가요', hint: '조금 멀거나 기다려도 좋아요', patch: { food: 'hotspot' } },
      { label: '동선에 있는 곳에서 편하게', hint: '이동과 대기를 줄여요', patch: { food: 'easy' } },
    ],
    picked: same,
  },
  {
    id: 'avoid',
    title: '못 먹는 음식이 있나요?',
    choices: ALLERGENS,
    options: [],
    picked: () => false,
  },
  {
    id: 'walk',
    title: '대중교통이 없으면 몇 분까지 걸을까요?',
    options: [
      { label: '10분', hint: '적게 걷고, 넘으면 택시', patch: { walk: 'little', walkLimit: 10 } },
      { label: '20분', hint: '적당히 걸어요', patch: { walk: undefined, walkLimit: 20 } },
      { label: '30분', hint: '많이 걸어도 좋아요', patch: { walk: 'much', walkLimit: 30 } },
    ],
    picked: (prefs, patch) => prefs.walkLimit === patch.walkLimit,
  },
  {
    id: 'companion',
    title: '누구와 가나요?',
    options: [
      { label: '혼자', patch: { companion: '혼자' } },
      { label: '친구·연인', patch: { companion: '친구·연인' } },
      { label: '부모님', patch: { companion: '부모님' } },
      { label: '아이와 함께', patch: { companion: '아이와 함께' } },
    ],
    picked: same,
  },
];
