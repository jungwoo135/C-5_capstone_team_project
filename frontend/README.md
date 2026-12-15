# 신중 모바일 앱

신중은 이웃끼리 중고 물품을 올리고 거래할 수 있는 앱입니다. 이 폴더에는 Expo 기반 모바일 클라이언트가 있습니다. 상품, 계정, 채팅, 거래 데이터는 Next.js 백엔드 API를 통해 조회하고 저장합니다. [백엔드 문서](https://github.com/jungwoo135/C-5_capstone_team_project/blob/develop/backend/README.md)

**기술 스택**은 Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router입니다. 최근 검색어와 프로필 편집 내용은 기기에 저장하고, Android Preview 빌드와 업데이트는 Expo Services로 배포합니다. [프로젝트 의존성](package.json)

## 로컬 실행

실행 예시는 Node.js 24 LTS와 npm 기준입니다. 아래 명령은 저장소 루트의 PowerShell에서 실행합니다. Expo 프로젝트의 `package.json`과 `.env`는 `frontend/`에 있습니다. [Expo SDK 호환 버전](https://docs.expo.dev/versions/v58.0.0/)

```powershell
cd frontend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env_example .env }
```

`.env`의 `EXPO_PUBLIC_API_URL`에 팀에서 공유한 백엔드 기본 주소를 입력합니다. 경로는 앱이 붙이므로 주소는 `/api` 앞까지만 적습니다. 로그인, 매물 등록, 채팅 등 인증이 필요한 기능은 HTTPS를 사용합니다. `EXPO_PUBLIC_` 변수는 앱 번들에 포함되므로 공개 가능한 설정값만 넣습니다. [환경 변수 예시](.env_example) · [Expo 환경 변수 문서](https://docs.expo.dev/guides/environment-variables/)

```dotenv
EXPO_PUBLIC_API_URL=https://api.example.com
EXPO_PUBLIC_ENABLE_TEST_TRADE_REOPEN=false
```

```powershell
npx expo start
```

`npm run android`, `npm run ios`, `npm run web`으로 대상 플랫폼을 지정할 수 있습니다. 백엔드 연결은 `/api-test` 화면이나 설정한 서버의 `GET /api/health`에서 확인합니다. [연결 테스트 화면](src/app/api-test.tsx)

## 기능과 화면

| 기능 | 화면 또는 경로 | 동작 |
| --- | --- | --- |
| 계정 | `/`, `/email-login`, `/email-signup`, `/signup` | 이메일 회원가입, 이메일 또는 닉네임 로그인, 게스트 둘러보기. 회원가입 시 법정동 이름을 검색해 동네를 선택합니다. |
| 상품 탐색 | `/home`, `/search-results`, `/recent-items`, `/product/{id}` | 제목 검색, 정렬, 최근 30일 목록, 상품 상세. 공개 목록은 판매 중과 예약 중인 물품을 표시합니다. |
| 사진 검색 | `/image-search`, `/image-search-results` | 촬영하거나 선택한 사진으로 검색하고, AI가 분류한 카테고리의 관련성순으로 판매 중 상품을 표시합니다. |
| 매물 등록 | `/register`, `/register-photos`, `/register-category` | 사진 업로드, AI 카테고리 추천, 등록 및 사진 인증. 추천 카테고리는 직접 변경할 수 있습니다. |
| 채팅과 거래 | `/chat`, `/chat/{roomId}`, `/chat/{roomId}/places`, `/trade-review/{itemId}` | 메시지 조회·전송, 위치 제출, 거래 완료, 상대방 평가. 거래 완료 후 이전 대화를 읽을 수 있습니다. |
| 내 정보 | `/profile`, `/sales-history`, `/purchase-history`, `/wishlist`, `/settings` | 신뢰 점수, 거래 내역, 관심 물건, 로그아웃. 프로필 사진과 소개 등을 편집한 내용은 기기에 저장됩니다. |

Apple·Google·네이버 로그인은 버튼 UI까지 구성되어 있습니다.

## 폴더 구조

```text
frontend/
├── assets/             앱 아이콘과 이미지
├── src/
│   ├── app/            Expo Router 화면과 공통 레이아웃
│   ├── components/     공통 UI와 화면 간 공유 상태
│   ├── hooks/          채팅 갱신, 관심 물건, 로그인 확인
│   ├── services/       API 호출, 응답 검사, 앱 데이터 처리
│   ├── constants/      공통 색상 등 설정
│   ├── data/           법정동 코드 등 앱에 포함된 데이터
│   └── types/          공통 TypeScript 타입
├── app.json            앱 이름, 아이콘, 권한, 업데이트 런타임
├── eas.json            development, preview, production 빌드 프로필
└── package.json        실행 명령과 의존성
```

앱 진입점은 `expo-router/entry`입니다. `src/app/index.tsx`가 첫 화면이고, `_layout.tsx`가 공통 내비게이션을 구성합니다. 예를 들어 `chat/[roomId].tsx`는 `/chat/12`처럼 방 ID를 받는 화면입니다. `(photo-search)`는 사진 검색과 결과 화면을 묶는 그룹입니다. [공통 레이아웃](src/app/_layout.tsx) · [Expo Router 파일 규칙](https://docs.expo.dev/router/basics/notation/)

## API 연결

화면이나 훅이 기능별 서비스 함수를 호출하면, `apiRequest()`가 `EXPO_PUBLIC_API_URL`과 경로를 합쳐 `fetch()`를 실행합니다. 로그인 후에는 세션 쿠키를 사용하는 요청에 `credentials: 'include'`를 지정합니다. 공통 함수는 기본 10초의 제한 시간을 적용하고 HTTP 오류의 상태 코드와 `detail`을 `ApiError`로 전달합니다. [공통 API 코드](src/services/api.ts)

| 영역 | 주요 API | 클라이언트 코드 |
| --- | --- | --- |
| 인증 | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` | [auth-service.ts](src/services/auth-service.ts) |
| 상품 | `GET /api/items`, `GET /api/items/{id}` | [item-service.ts](src/services/item-service.ts) |
| 사진 검색 | `POST /api/items/search-by-photo` | [photo-search-service.ts](src/services/photo-search-service.ts) |
| 사진 및 등록 | `POST /api/uploads`, `POST /api/items/classify`, `POST /api/items`, `POST /api/items/{id}/authenticate` | [listing-service.ts](src/services/listing-service.ts) |
| 채팅과 위치 | `/api/chats/{roomId}/messages`, `/api/chats/{roomId}/location`, `/api/chats/{roomId}/places` | [chat-service.ts](src/services/chat-service.ts) |
| 거래 및 평가 | `POST /api/chats/{roomId}/complete`, `GET /api/users/me/trades`, `POST /api/evaluations` | [trade-service.ts](src/services/trade-service.ts) |

### 거래 장소와 테스트 설정

- 거래 장소는 두 사람의 위치가 모두 제출되면 서버 추천 결과를 표시합니다. 중간 지점에서 1km 이내에 결과가 없으면 자동으로 3km까지 다시 요청합니다. [거래 장소 화면](src/app/chat/%5BroomId%5D/places.tsx)
- 판매 완료 취소는 기본값이 `false`인 테스트 기능입니다. 앱의 `EXPO_PUBLIC_ENABLE_TEST_TRADE_REOPEN=true`와 `ENABLE_TEST_TRADE_REOPEN=true`가 설정된 테스트 서버의 `POST /api/trades/reopen`이 필요합니다. 판매자와 구매자 모두 평가를 남기지 않은 거래를 대상으로 합니다. [거래 서비스](src/services/trade-service.ts)

## 검사와 Android Preview 배포

`frontend/`에서 타입과 Expo 의존성을 확인합니다.

```powershell
npx tsc --noEmit
npx expo-doctor
```

프로젝트 권한이 있는 Expo 계정에서 `preview` 프로필로 Android 설치용 APK를 생성할 수 있습니다. [프로젝트 대시보드](https://expo.dev/accounts/jungwoo24s-team/projects/frontend-app) · [Expo APK 빌드 문서](https://docs.expo.dev/build-reference/apk/)

```powershell
npx eas-cli@latest build --platform android --profile preview
```

호환되는 기존 APK에 화면이나 JavaScript 변경을 전달할 때는 `preview` 채널에 업데이트를 게시합니다. 이때 API 주소는 Expo의 `preview` 환경 변수에서 가져옵니다. [Expo Update 문서](https://docs.expo.dev/eas-update/getting-started/) · [Expo 배포 환경 변수 문서](https://docs.expo.dev/eas/environment-variables/usage/)

```powershell
npx eas-cli@latest update --channel preview --environment preview --platform android --message "Describe the change"
```

이 앱의 런타임 정책은 `appVersion`입니다. 네이티브 의존성이나 권한 설정처럼 설치본의 네이티브 구성이 바뀌면 앱 버전을 올리고 새 APK를 빌드합니다. [런타임 설정](app.json) · [Expo 런타임 버전 문서](https://docs.expo.dev/eas-update/runtime-versions/)
