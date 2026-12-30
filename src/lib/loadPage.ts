/**
 * 화면 코드를 내려받는다. 실패하면(연결 끊김, 새로 배포되어 옛 파일이 사라짐)
 * 빈 화면이 되지 않게 안내 화면을 대신 돌려준다.
 */
export const loadPage = <P>(load: () => Promise<P>, failed: P) =>
  load().then(
    (page) => ({ default: page }),
    () => ({ default: failed }),
  );

/** 미리 받아 둘 수 있는 화면. 받은 뒤에는 `ready()`로 바로 꺼낸다 */
export function preloadable<P>(load: () => Promise<P>, failed: P) {
  let page: P | undefined;
  let pending: Promise<{ default: P }> | undefined;
  return {
    load: () =>
      (pending ??= loadPage(load, failed).then((loaded) => {
        page = loaded.default;
        return loaded;
      })),
    ready: () => page,
  };
}
