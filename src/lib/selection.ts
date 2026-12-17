/**
 * 목록에서 하나를 눌렀을 때의 선택. 누를 때마다 고르고 풀며,
 * range(shift)면 직전에 누른 것(anchor)부터 지금 것까지를 모두 더한다. 결과는 목록 순서
 */
export function selectItem(ids: string[], selected: string[], id: string, anchor: string | null, range: boolean): string[] {
  const next = new Set(selected);
  const from = anchor === null ? -1 : ids.indexOf(anchor);
  const to = ids.indexOf(id);
  if (range && from >= 0) {
    ids.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((v) => next.add(v));
  } else if (next.has(id)) next.delete(id);
  else next.add(id);
  return ids.filter((v) => next.has(v));
}

/** 내 여행 | 내가 만든 공유 여행 | 참여한 여행 */
export type RemovalKindType = 'own' | 'shared' | 'member';

/** 고른 여행들을 없애기 전에 보여 줄 버튼 이름과 확인 문구 */
export function removalPlan(kinds: RemovalKindType[]): { label: string; question: string } {
  const count = (kind: RemovalKindType) => kinds.filter((k) => k === kind).length;
  const [own, shared, member] = [count('own'), count('shared'), count('member')];
  const label = member === 0 ? '삭제' : member === kinds.length ? '나가기' : '삭제·나가기';
  const lines = [
    own && `· 내 여행 ${own}개 삭제`,
    shared && `· 내가 만든 공유 여행 ${shared}개 삭제 (함께하는 모든 사람에게서 사라져요)`,
    member && `· 참여한 여행 ${member}개에서 나가기`,
  ].filter(Boolean);
  return { label, question: `${lines.join('\n')}\n\n계속할까요? 되돌릴 수 없어요.` };
}
