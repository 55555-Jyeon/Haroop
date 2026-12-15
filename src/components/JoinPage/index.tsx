import { useState } from 'react';
import { Users } from 'lucide-react';
import { Loading } from '../Loading';
import { copyText } from '../../lib/clipboard';
import { isKakaoTalk, openOutsideKakao } from '../../lib/inApp';
import { HOME_HASH, tripHash } from '../../lib/route';
import { useAccountStore } from '../../store/useAccountStore';
import { useShareStore } from '../../store/useShareStore';
import styles from './style.module.scss';

/** 초대 링크를 연 화면 */
export function JoinPage({ id }: { id: string }) {
  const status = useAccountStore((s) => s.status);
  const signIn = useAccountStore((s) => s.signIn);
  const { me, join, message } = useShareStore();
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleJoin = async () => {
    setWorking(true);
    if (await join(id)) window.location.replace(tripHash(id));
    setWorking(false);
  };

  return (
    <section className={styles.join}>
      <Users size={32} />
      <h1>여행에 초대받았어요</h1>
      {isKakaoTalk() ? (
        <>
          <p>
            카카오톡 안에서는 구글 로그인이 안 돼요. 휴대폰 브라우저가 열리지 않았다면 아래 버튼을 눌러 주세요. 그래도
            안 되면 링크를 복사해 Safari나 Chrome에 붙여 넣으면 돼요.
          </p>
          <button type="button" onClick={() => openOutsideKakao()}>
            다른 브라우저로 열기
          </button>
          <button
            type="button"
            className={styles.sub}
            onClick={() => void copyText(window.location.href).then(setCopied)}
          >
            {copied ? '복사됨' : '링크 복사'}
          </button>
        </>
      ) : status === 'off' ? (
        <p>지금은 로그인을 쓸 수 없어 참여할 수 없어요.</p>
      ) : (
        <>
          <p>참여하면 일정을 함께 보고 고칠 수 있어요. 함께하는 사람에게는 구글 계정 이름이 보여요.</p>
          {status === 'loading' ? (
            <Loading label="불러오는 중이에요" />
          ) : me ? (
            <button type="button" disabled={working} onClick={() => void handleJoin()}>
              {working ? '참여하는 중' : '참여하기'}
            </button>
          ) : (
            <button type="button" onClick={() => void signIn()}>
              구글 로그인하고 참여
            </button>
          )}
        </>
      )}
      {message && <p role="alert">{message}</p>}
      <a href={HOME_HASH}>홈으로</a>
    </section>
  );
}
