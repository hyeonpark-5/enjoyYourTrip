# EnjoyTrip Frontend

Vue 3 + Vite로 만든 SPA입니다. 데이터는 모두 백엔드 REST API(`/api/v1/**`)에서 받고, 로그인은 Keycloak이 맡습니다.

정적 HTML + ES 모듈 JavaScript 버전을 화면과 기능은 그대로 두고 구조만 Vue로 옮겼습니다. 이전 버전은 `legacy/`에 보관했습니다. 스타일은 이전 CSS를 그대로 쓰고 있고, 이후 Tailwind CSS로 바꿀 예정입니다.

## 실행

Node.js 20.19 이상(또는 22.12 이상)이 필요합니다.

1. 설정 파일을 만듭니다. `.env.local`은 깃에 올라가지 않습니다.

   ```bash
   cp .env.example .env.local
   ```

   | 키 | 값 |
   | --- | --- |
   | `VITE_API_BASE_URL` | 백엔드 주소 (예: `http://localhost:8080`) |
   | `VITE_KAKAO_APP_KEY` | Kakao JavaScript 키. Kakao Developers의 Web 플랫폼에 `http://localhost:5500`을 등록해야 합니다. |
   | `VITE_KEYCLOAK_URL` | Keycloak 주소 (예: `http://localhost:8180`) |
   | `VITE_KEYCLOAK_REALM` | `enjoyyourtrip` |
   | `VITE_KEYCLOAK_CLIENT_ID` | `enjoyyourtrip-frontend` |

   `VITE_` 값은 빌드 결과(브라우저)에 그대로 들어가므로 비밀값은 넣지 않습니다.

2. 패키지를 설치하고 개발 서버를 띄웁니다.

   ```bash
   npm install
   npm run dev
   ```

   http://localhost:5500 에서 열립니다. 배포용 빌드는 `npm run build`(결과: `dist/`)입니다.

### 포트를 5500으로 고정한 이유

아래 설정이 모두 `http://localhost:5500` 기준이라 개발 서버도 5500에서만 뜹니다(`strictPort`, 포트가 사용 중이면 다른 포트로 바꾸지 않고 실패).

- Keycloak 클라이언트 `enjoyyourtrip-frontend`의 redirect URI, Web Origins, 로그아웃 후 redirect URI (`backend/keycloak/realm-enjoyyourtrip.json`)
- Kakao 지도 Web 플랫폼 도메인
- 백엔드 CORS 허용 주소 `app.cors.allowed-origins` (`backend/src/main/resources/application-local.yaml`)

포트를 바꾸려면 위 세 곳을 함께 바꿔야 합니다. Keycloak은 realm이 이미 있으면 JSON을 다시 읽지 않으므로 관리 콘솔에서 클라이언트 설정을 직접 고쳐야 합니다.

## 구조

```
index.html                 Vite 진입 HTML (저장된 다크 모드를 렌더링 전에 적용)
public/
  silent-check-sso.html    Keycloak 로그인 세션을 숨은 iframe으로 확인할 때 쓰는 빈 페이지
src/
  main.js                  Keycloak 세션 확인 → 라우터 설치 → 앱 마운트
  App.vue                  헤더 + 본문(RouterView) + 푸터, 로그인·관리자 화면 확인
  api/client.js            API 호출, Access Token 첨부, INVALID_TOKEN이면 갱신 후 한 번 재시도, ProblemDetail → ApiError
  auth/keycloak.js         keycloak-js 인스턴스, check-sso 초기화
  stores/auth.js           (Pinia) 로그인 회원 정보, 로그인·회원가입·로그아웃·계정 관리
  stores/notice.js         (Pinia) 화면 상단 알림
  router/index.js          라우트, 로그인 필요 화면이면 Keycloak 로그인으로 이동, 화면 제목
  composables/             다크 모드(useTheme), 본인 사진 Blob URL(usePhotoUrl)
  components/
    layout/                헤더, 푸터, 로고, 테마 전환 버튼
    common/                페이지 번호, 지도 연결 안내
    tour/                  관광지 카드, 상세 패널, 설명 모달, 마커 범례
    hotplace/              핫플레이스 카드
  views/                   화면
  constants/               관광지 테마, 지역 목록
  utils/                   날짜·금액 표시, Kakao SDK 로더, 지도 마커용 DOM 생성
  assets/css/              스타일 (이전 버전 CSS 그대로)
legacy/                    Vue 전환 전 정적 HTML + JavaScript 버전 (보관용, legacy/serve.py로 실행)
```

## 화면과 주소

| 화면 | 주소 | 로그인 |
| --- | --- | --- |
| 메인 | `/` | |
| 관광지 찾기 | `/tour?areaCode=&contentTypeId=&keyword=&focus=` | |
| 나만의 핫플레이스 | `/hotplaces` | 필요 |
| 핫플레이스 등록 / 수정 | `/hotplaces/new?placeId=` / `/hotplaces/:id/edit` | 필요 |
| 여행 계획 목록 | `/plans` | 필요 |
| 여행 계획 만들기 / 수정 | `/plans/new` / `/plans/:id/edit` | 필요 |
| 커뮤니티 | `/board?type=NOTICE\|POST&key=&word=&page=` | |
| 게시글 | `/posts/:id` | |
| 글쓰기 / 글 수정 | `/posts/new?type=` / `/posts/:id/edit` | 필요 |
| 내 정보 / 수정 | `/me` / `/me/edit` | 필요 |
| 회원 정보 / 수정 (관리자) | `/members/:id` / `/members/:id/edit` | 필요 |
| 멤버 목록 | `/members` | 관리자 |

검색 조건과 페이지는 주소에 남겨 새로고침·뒤로가기에도 유지합니다. 같은 화면이라도 주소가 바뀌면 화면을 새로 그립니다.

## 인증 흐름 (Keycloak)

- 로그인, 회원가입, 비밀번호 변경 화면은 Keycloak이 제공합니다. 프론트는 `keycloak-js`로 Authorization Code + PKCE 흐름을 씁니다.
- Access Token은 `keycloak-js`가 메모리에 들고 있다가 만료 30초 전에 갱신합니다. 브라우저 저장소와 Pinia에는 토큰을 두지 않고, Pinia에는 회원 정보만 둡니다.
- 앱을 띄우기 전에 `check-sso`로 Keycloak 로그인 세션을 조용히 확인합니다(새로고침, 새 탭에서도 로그인 유지). 라우터보다 먼저 실행해, 로그인 후 돌아온 주소의 `#state=&code=`를 keycloak-js가 처리하고 지우게 합니다. 이 때문에 라우터는 history 모드를 씁니다.
- 로그인이 필요한 화면에 비로그인으로 들어오면 Keycloak 로그인 화면으로 보내고, 로그인 후 그 화면으로 돌아옵니다.
- 처음 로그인하면 백엔드 `GET /api/v1/members/me`가 회원 정보를 만듭니다. 역할(USER/ADMIN)은 Keycloak realm 역할을 따릅니다.
- 회원 탈퇴 시 백엔드가 Keycloak 계정을 비활성화하고, 프론트는 Keycloak에서 로그아웃합니다.
