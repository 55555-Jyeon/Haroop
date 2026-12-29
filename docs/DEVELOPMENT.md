# 개발 문서

React + TypeScript + Vite 웹 앱이고, 외부 API 키가 필요한 호출은 Vercel 서버리스 함수(`api/`)를 거친다.

## 실행

```bash
npm install
npm run dev     # 로컬. api/ 함수는 뜨지 않아 AI 추천과 실제 이동 시간은 동작하지 않는다
npm test
npm run lint
npm run build
```

## 배포 (Vercel)

환경 변수를 넣거나 바꾼 뒤에는 재배포해야 적용된다. 키는 모두 선택이며, 없으면 해당 기능만 빠진다.

| 환경 변수 | 쓰는 곳 | 발급 |
|---|---|---|
| `GEMINI_API_KEY` (`GEMINI_MODEL`) | AI 초안·순서 다듬기 (`api/draft.ts`, `api/recommend.ts`) | aistudio.google.com 무료 등급. 결제 수단을 연결하지 않으면 과금되지 않는다 |
| `ORS_API_KEY` | 도보·차량 이동 시간 (`api/travel-times.ts`) | account.heigit.org 무료 플랜 |
| `GOOGLE_PLACES_API_KEY` | 근처 식당 추천 (`api/restaurants.ts`) | Google Cloud 콘솔에서 Places API (New)를 켜고 발급. 결제 계정이 필요하고 무료 사용량을 넘으면 과금된다 |
| `VITE_FIREBASE_*` 4개 | 로그인·저장·공유 | Firebase 콘솔 |

- 대중교통 시간(`api/transit.ts`)은 [Transitous](https://transitous.org/api/)를 키 없이 쓴다.
  **오픈소스·비상업 프로젝트만** 쓸 수 있으므로 저장소 공개와 라이선스를 유지해야 한다.
- 식당 추천은 IP당 1분 10번·하루 50번, 전체 하루 300번으로 제한한다. 함수 인스턴스 메모리에만 세므로, 확실한 상한은 Google Cloud 콘솔의 Places API 할당량으로 건다.
- 키가 없으면 API가 501, 무료 한도를 넘으면 429를 돌려주고, 화면은 거리 기반으로 대신 보여 준다.

## 로그인·저장·공유 설정

Firebase 설정이 없으면 로그인 버튼이 보이지 않고, 여행은 탭을 닫을 때까지만 남는다(sessionStorage). 로그인하면 브라우저와 계정에 저장한다(`src/lib/storage.ts`).

1. Firebase 프로젝트에서 웹 앱을 등록하고 Authentication의 Google 로그인과 Firestore를 켠다.
2. `.env.example`을 `.env.local`로 복사해 값을 채운다. Vercel 환경 변수에도 같은 이름으로 넣는다.
3. Authentication > Settings > Authorized domains에 배포 주소를 추가한다. **배포 주소를 바꾸면 새 주소도 반드시 추가한다.** 빠지면 로그인만 `auth/unauthorized-domain`으로 실패한다.
   배포 주소에서는 로그인 처리를 같은 주소에서 한다(`vercel.json` 중계, `src/lib/cloud.ts`의 `PROXIED_HOST`). 주소를 바꾸면 둘을 확인하고, Google Cloud 콘솔의 OAuth 웹 클라이언트 > 승인된 리디렉션 URI에 `https://<배포 주소>/__/auth/handler`를 **추가**한다. 로컬용 `https://<프로젝트>.firebaseapp.com/__/auth/handler`는 남겨 둔다.
4. Firestore > Rules에 [firestore.rules](../firestore.rules) 내용을 붙여 넣고 게시한다. 규칙이 바뀌면 다시 게시한다.

## 구조

```
api/                       서버리스 함수 (외부 API 프록시)
src/components/            화면 컴포넌트
src/store/usePlaceStore.ts 여행·장소·일정 (localStorage 저장)
src/store/useShareStore.ts 함께 짜기 (초대·수정 권한·실시간 반영)
src/store/useDraftStore.ts AI 초안 작업
src/lib/itinerary.ts       동선 묶기(k-means + 경로 정렬)·AI 응답 검증
src/lib/schedule.ts        시간표 계산
src/lib/meals.ts           끼니 자리
src/lib/variety.ts         같은 종류 나누기·다른 후보
src/lib/prefs.ts           취향 질문
src/lib/draft.ts           AI 장소 추천 요청·지도 확인
src/lib/placeSearch.ts     장소 검색 (Nominatim)
```

## 문서

- [처음 기획서](PLANNING.md) (작성 당시 기준)
- [기능별 설계 문서](superpowers/specs/)
