import { afterEach, describe, expect, it, vi } from 'vitest';
import { externalBrowserUrl, isKakaoTalk, openOutsideKakao } from './inApp';

const KAKAO = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 KAKAOTALK 10.8.5';
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Safari/604.1';
const link = 'https://haroop.vercel.app/#/join/abc';

function visit(userAgent: string) {
  const location = { href: link };
  vi.stubGlobal('navigator', { userAgent });
  vi.stubGlobal('window', { location });
  return location;
}

afterEach(() => vi.unstubAllGlobals());

describe('카카오톡 안 브라우저', () => {
  it('카카오톡에서 연 것만 알아본다', () => {
    expect(isKakaoTalk(KAKAO)).toBe(true);
    expect(isKakaoTalk(SAFARI)).toBe(false);
  });

  it('#까지 포함한 주소를 기본 브라우저로 넘긴다', () => {
    expect(externalBrowserUrl(link)).toBe(
      'kakaotalk://web/openExternal?url=https%3A%2F%2Fharoop.vercel.app%2F%23%2Fjoin%2Fabc',
    );
  });

  it('카카오톡이면 기본 브라우저를 열고, 아니면 아무것도 하지 않는다', () => {
    const inKakao = visit(KAKAO);
    expect(openOutsideKakao()).toBe(true);
    expect(inKakao.href).toBe(externalBrowserUrl(link));

    const inSafari = visit(SAFARI);
    expect(openOutsideKakao()).toBe(false);
    expect(inSafari.href).toBe(link);
  });
});
