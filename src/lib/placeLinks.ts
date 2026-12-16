import type { Place } from '../types';

/** 장소 정보를 볼 수 있는 외부 검색 주소. 장소 이름과 도시 이름만 담는다 */
export function placeLinks(place: Place, city: string): { naver: string; google: string } {
  const withCity = (name: string) => (city && !name.includes(city) ? `${name} ${city}` : name);
  return {
    naver: `https://search.naver.com/search.naver?${new URLSearchParams({ query: withCity(place.officialName ?? place.name) })}`,
    google: `https://www.google.com/maps/search/?${new URLSearchParams({
      api: '1',
      query: withCity(place.localName ?? place.officialName ?? place.name),
    })}`,
  };
}

/** 이름만 아는 곳을 구글 지도에서 찾는 주소 */
export function mapSearchUrl(name: string, city: string): string {
  const query = city && !name.includes(city) ? `${name} ${city}` : name;
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`;
}
