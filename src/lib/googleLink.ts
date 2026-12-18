/**
 * 사용자가 붙여 넣은 구글 지도 링크에서 이름과 위치를 읽는다.
 * 주소 글자만 읽고 Google 페이지 내용은 가져오지 않는다.
 */
export interface MapLinkType {
  name?: string;
  lat?: number;
  lng?: number;
}

const NUMBER = String.raw`(-?\d{1,3}\.\d+)`;
const PAIR = new RegExp(`^\\s*${NUMBER},\\s*\\+?${NUMBER}\\s*$`);
// !3d!4d는 핀 위치, @는 화면 가운데라 핀을 먼저 본다
const PIN = new RegExp(`!3d${NUMBER}!4d${NUMBER}`);
const VIEW = new RegExp(`@${NUMBER},${NUMBER}`);
const SHORT = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//;

/** 글에서 구글 지도 주소를 찾는다. 휴대폰 공유는 이름 뒤에 주소가 붙는다 */
export function findMapLink(text: string): string | null {
  const url = text.match(/https?:\/\/\S+/)?.[0];
  if (!url) return null;
  return SHORT.test(url) || /^https:\/\/((www|maps)\.)?google\.[a-z.]+\/(maps|\?)|^https:\/\/maps\.google\.[a-z.]+\//.test(url)
    ? url
    : null;
}

export const isShortLink = (url: string) => SHORT.test(url);

const decode = (part: string) => {
  try {
    return decodeURIComponent(part.replace(/\+/g, ' ')).trim();
  } catch {
    return '';
  }
};

export function parseMapLink(url: string): MapLinkType {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {};
  }
  const params = ['q', 'query', 'll', 'destination'].map((key) => parsed.searchParams.get(key) ?? '');
  const pair =
    url.match(PIN) ??
    params.map((value) => value.match(PAIR)).find(Boolean) ??
    decode(parsed.pathname).match(new RegExp(`/search/\\s*${NUMBER},\\s*\\+?${NUMBER}`)) ??
    url.match(VIEW);
  const [lat, lng] = pair ? [Number(pair[1]), Number(pair[2])] : [undefined, undefined];
  const inPath = parsed.pathname.match(/\/place\/([^/@]+)/)?.[1];
  const inQuery = params.slice(0, 2).find((value) => value && !PAIR.test(value));
  const name = (inPath ? decode(inPath) : inQuery?.trim()) || undefined;
  return {
    // 좌표를 도·분·초로 쓴 이름은 이름이 아니다
    ...(name && !/°/.test(name) && !PAIR.test(name) && { name: name.slice(0, 60) }),
    ...(lat !== undefined && lng !== undefined && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && { lat, lng }),
  };
}

/** 링크(짧은 주소는 서버에서 풀어서)를 읽는다. 읽지 못하면 null */
export async function readMapLink(text: string, signal?: AbortSignal): Promise<MapLinkType | null> {
  let url = findMapLink(text);
  if (!url) return null;
  // 주소 앞에 함께 온 글은 장소 이름이다
  const shared = text.slice(0, text.indexOf(url)).trim().split('\n')[0]?.trim();
  if (isShortLink(url)) {
    const res = await fetch(`/api/maplink?${new URLSearchParams({ url })}`, { signal });
    if (!res.ok) return null;
    url = ((await res.json()) as { url?: string }).url ?? '';
  }
  const link = parseMapLink(url);
  const name = link.name ?? (shared ? shared.slice(0, 60) : undefined);
  return { ...link, ...(name && { name }) };
}
