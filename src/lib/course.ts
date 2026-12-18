import { parseSuggestions, type Suggestion } from './draft';

export const MAX_STOPS = 15;

/** 붙여 넣은 안내문을 장소 이름 목록으로 나눈다. 줄바꿈·쉼표·화살표를 경계로 보고 번호는 뗀다 */
export function splitNames(text: string): string[] {
  const names = text
    .split(/[\n,、·>→/]|->|\s-\s/)
    .map((part) => part.replace(/^\s*(?:\d+[.)]\s*|[-•*①-⑮]\s*)/, '').trim())
    .filter((part) => part && part !== '-');
  return [...new Set(names)].slice(0, MAX_STOPS);
}

export type CourseResultType =
  | { status: 'ok'; stops: Suggestion[] }
  | { status: 'not-configured' | 'rate-limited' | 'busy' | 'error' };

/** names가 비어 있으면 대표 코스를, 있으면 그 이름들의 현지 표기를 받는다 */
export async function requestCourse(
  body: { city: string; country: string; tour: string; names: string[] },
  signal?: AbortSignal,
): Promise<CourseResultType> {
  try {
    const res = await fetch('/api/course', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (res.status === 501) return { status: 'not-configured' };
    if (res.status === 429) return { status: 'rate-limited' };
    if (res.status === 503) return { status: 'busy' };
    if (!res.ok) return { status: 'error' };
    return { status: 'ok', stops: parseSuggestions(await res.json()) };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { status: 'error' };
  }
}

/** AI가 답하지 못해도 적어 준 이름 그대로 지도에서 찾아볼 수 있게 한다 */
export const asStops = (names: string[]): Suggestion[] =>
  names.map((name) => ({ name, localName: name, category: '관광지', reason: '', spare: false }));
