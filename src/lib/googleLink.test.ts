import { describe, expect, it } from 'vitest';
import { findMapLink, parseMapLink, readMapLink } from './googleLink';

describe('parseMapLink', () => {
  it('장소 주소에서는 화면 가운데보다 핀 위치를 읽는다', () => {
    const url =
      'https://www.google.com/maps/place/%E3%82%AF%E3%83%AA%E3%82%B9%E3%83%9E%E3%82%B9%E3%83%84%E3%83%AA%E3%83%BC%E3%81%AE%E6%9C%A8/@43.60,142.40,15z/data=!3m1!4b1!4m6!3m5!1sx!8m2!3d43.6226!4d142.4331!16s';
    expect(parseMapLink(url)).toEqual({ name: 'クリスマスツリーの木', lat: 43.6226, lng: 142.4331 });
  });

  it('좌표만 있는 검색 주소', () => {
    expect(parseMapLink('https://www.google.com/maps/search/?api=1&query=43.1,141.2')).toEqual({ lat: 43.1, lng: 141.2 });
    expect(parseMapLink('https://www.google.com/maps/search/43.1,+141.2?entry=tts')).toEqual({ lat: 43.1, lng: 141.2 });
  });

  it('좌표 없이 이름만 있는 주소', () => {
    expect(parseMapLink('https://maps.google.com/?q=Daimaru+Sapporo&ftid=0x1:0x2')).toEqual({ name: 'Daimaru Sapporo' });
  });
});

describe('findMapLink', () => {
  it('공유한 글에서 구글 지도 주소만 찾는다', () => {
    expect(findMapLink('크리스마스 트리\nhttps://maps.app.goo.gl/abc123')).toBe('https://maps.app.goo.gl/abc123');
    expect(findMapLink('https://example.com/maps')).toBeNull();
    expect(findMapLink('비에이 역')).toBeNull();
  });

  it('긴 주소는 서버를 거치지 않고 앞의 글을 이름으로 쓴다', async () => {
    await expect(readMapLink('크리스마스 트리 https://www.google.com/maps/@43.6,142.4,15z')).resolves.toEqual({
      name: '크리스마스 트리',
      lat: 43.6,
      lng: 142.4,
    });
  });
});
