import { describe, expect, it } from 'vitest';
import { authDomainFor, usesRedirect } from './cloud';

describe('usesRedirect', () => {
  it('배포 주소의 터치 기기에서만 페이지 이동 방식으로 로그인한다', () => {
    expect(usesRedirect('haroop.vercel.app', true)).toBe(true);
    expect(usesRedirect('haroop.vercel.app', false)).toBe(false);
    // 로그인 처리 주소가 다르면 이동 방식은 결과를 받지 못할 수 있다
    expect(usesRedirect('localhost', true)).toBe(false);
  });
});

describe('authDomainFor', () => {
  it('배포 주소에서는 같은 주소에서 로그인을 처리해, 휴대폰 브라우저에서도 결과가 돌아오게 한다', () => {
    expect(authDomainFor('haroop.vercel.app', 'x.firebaseapp.com')).toBe('haroop.vercel.app');
  });

  it('중계가 없는 주소(로컬·미리보기)에서는 설정한 값을 쓴다', () => {
    expect(authDomainFor('localhost', 'x.firebaseapp.com')).toBe('x.firebaseapp.com');
    expect(authDomainFor(undefined, 'x.firebaseapp.com')).toBe('x.firebaseapp.com');
  });
});
