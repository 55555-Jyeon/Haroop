import { describe, expect, it } from 'vitest';
import { authDomainFor } from './cloud';

describe('authDomainFor', () => {
  it('배포 주소에서는 같은 주소에서 로그인을 처리해, 휴대폰 브라우저에서도 결과가 돌아오게 한다', () => {
    expect(authDomainFor('haroop.vercel.app', 'x.firebaseapp.com')).toBe('haroop.vercel.app');
  });

  it('중계가 없는 주소(로컬·미리보기)에서는 설정한 값을 쓴다', () => {
    expect(authDomainFor('localhost', 'x.firebaseapp.com')).toBe('x.firebaseapp.com');
    expect(authDomainFor(undefined, 'x.firebaseapp.com')).toBe('x.firebaseapp.com');
  });
});
