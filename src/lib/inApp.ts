/** 카카오톡 안에 내장된 브라우저인지. 구글은 이런 브라우저의 로그인을 막는다 */
export const isKakaoTalk = (userAgent = globalThis.navigator?.userAgent ?? '') => /KAKAOTALK/i.test(userAgent);

/** 카카오톡이 휴대폰 기본 브라우저로 열어 주는 주소 */
export const externalBrowserUrl = (url: string) => `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;

/** 카카오톡 안이면 지금 주소를 기본 브라우저로 열고 true */
export function openOutsideKakao() {
  if (!isKakaoTalk()) return false;
  window.location.href = externalBrowserUrl(window.location.href);
  return true;
}
