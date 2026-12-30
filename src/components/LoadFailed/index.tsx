import styles from './style.module.scss';

/** 화면 코드를 내려받지 못했을 때. 새로고침하면 최신 파일을 다시 받는다 */
export function LoadFailed() {
  return (
    <div className={styles.failed} role="alert">
      <p>화면을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</p>
      <button type="button" className={styles.retry} onClick={() => window.location.reload()}>
        다시 불러오기
      </button>
    </div>
  );
}
