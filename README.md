
# THE THIRD GUESS

> 세 번의 기회, 하나의 진실.

## 프로젝트 소개

바다거북 스프의 수평적 사고 퀴즈 형식을 기반으로 제작하는
웹 브라우저 추리 게임 플랫폼입니다.

플레이어는 주어진 사건 설명과 단서를 분석하여
최대 3회의 정답 제출 기회 안에 사건의 진실을 밝혀야 합니다.

## 주요 기능

- 회원가입 및 로그인
- 공식 스토리 플레이
- 사용자 제작 스토리 플레이
- 선택형 단서 열람 시스템
- 스토리별 단서 열람 규칙
- 최대 3회 정답 제출
- 게임 진행 상황 및 전적 저장
- 사용자 스토리 제작 및 즉시 게시
- 공식 스토리 점수 및 랭킹
- 스토리 검색, 정렬 및 좋아요

## 기술 스택

### Frontend

- React
- Vite
- JavaScript
- CSS

### Backend

- Node.js
- Express
- JWT
- bcrypt

### Database

- SQLite
- Node.js 내장 `node:sqlite` (`DatabaseSync`)

### Test

- Vitest
- Supertest

### Deployment

- JCloud

## 개발 명세서

[Development Specification v3](./THIRD_GUESS_DEVELOPMENT_SPEC_v3.md)

## 보고서

[Term Project 보고서 PDF](docs/report.pdf) · 원본은 [`docs/report/report.html`](docs/report/report.html)이며 `node docs/report/build-pdf.mjs --name 이름 --id 학번`으로 다시 만듭니다(Edge 또는 Chrome 필요).

## 개발 상태

개발 환경, 회원 인증, 공식 스토리 8개 시드·공개 조회, 핵심 게임·선택형 단서 해금, 사용자 스토리 제작·임시저장·게시·비공개·삭제를 구현했습니다. Windows Smart App Control의 네이티브 모듈 차단에 대응해 SQLite 연결을 `node:sqlite`로 전환했고, 로그인·상단 메뉴·사용자 정보 화면의 이동 구조를 정리했습니다. 2026-12-03 회귀 테스트는 45/45 통과했고 프론트엔드 빌드도 성공했습니다. 2026-12-20에 7단계(공식 점수·랭킹·좋아요·플레이 기록·통계)를 구현했고 `npm test` 60/60, 빌드, 임시 DB HTTP 흐름 19/19를 확인했습니다. 같은 날 JCloud에 배포했고, 배포 사이트에서 휴대폰으로 정답 제출과 랭킹·플레이 기록·좋아요 반영을, PC의 다른 계정에서 그 결과를 직접 확인했습니다. 2026-12-03에 미검증으로 남았던 상단바 구성과 휴대폰 화면 배치도 12-20에 직접 확인했습니다. 자세한 내용은 [테스트 기록](docs/TEST.md)에 있습니다.

## 프로젝트 정보

- 과목: 웹서비스설계
- 구분: 2026학년도 2학기 Term Project

## 구현 범위

React + Vite 화면과 Express API를 분리하고, Vite `/api` 프록시와 SQLite 연결을 구성했습니다. 9개 테이블 스키마를 사용합니다. 회원 인증, 공식·사용자 스토리 목록·상세, 사용자 스토리 제작·게시·관리, 게임 시작·이어하기·재도전, 선택형 단서 해금, 3회 정답 제출 및 결과 화면이 동작합니다. 진행 중에는 사용자가 직접 해금한 단서 본문만 서버에서 전송하며, 최초·오답별 열람 개수는 스토리별 DB 정책을 사용합니다.

## 로컬 설치 및 실행

Node.js 24.22.3 이상 25 미만과 npm이 필요합니다. 현재 검증 환경은 Windows 11, Node.js 24.22.3, npm 11.19.1입니다. 이전 Node.js 22.23.2 검증은 `better-sqlite3`을 사용하던 과거 버전의 결과입니다. 저장소 루트(`three-guess`)에서 실행합니다.

```sh
npm install
npm run db:init
npm run dev
```

현재 사용자 환경의 NVM 2.0.0 shim은 `npm` 실행을 NVM4306으로 차단하며, `npm.cmd`는 PATH에 없습니다. 설치된 Node 24 경로를 세션 PATH 앞에 두고 해당 버전의 `npm.cmd`를 직접 호출하면 실행됩니다. 이 방법은 NVM 설정이나 보안 기능을 변경하지 않습니다.

```powershell
$node24 = 'C:\Users\kimsi\AppData\Local\Author Software\nvm\installs\v24.22.3'
$env:Path = "$node24;$env:Path"
& "$node24\node.exe" --version
& "$node24\npm.cmd" --version
& "$node24\npm.cmd" ci
& "$node24\npm.cmd" run db:init
& "$node24\npm.cmd" run db:seed
& "$node24\npm.cmd" run dev
```

새 터미널마다 PATH 설정이 필요합니다. NVM shim의 신뢰 오류 자체를 복구하려면 설치된 npm 파일의 변경이 예상된 것인지 확인한 뒤 NVM 안내에 따라 신뢰할 수 있는 설치에서 `nvm reshim` 또는 해당 Node 버전 재설치를 진행해야 합니다. NVM이 레지스트리 접근 거부를 보고하면 사용자 권한/관리자 정책 확인이 필요합니다. 무결성 검증을 끄거나 신뢰하지 않는 파일을 무조건 등록하지 마세요.

**Windows 11 Smart App Control 기록 (2026-12-02, 전환 전):** 이 PC에서 `better_sqlite3.node`가 정책 `{0283ac0f-fff1-49ae-ada1-8a933130cad6}`에 차단되어 당시 백엔드 시작과 테스트 40개가 실패했습니다. 2026-12-01의 40/40 통과 기록과 이 차단 기록은 [테스트 문서](docs/TEST.md)에 유지했습니다. **현재 코드는 `node:sqlite`로 전환되어** 같은 Windows PC에서 테스트 45개, 개발·프로덕션 서버 및 Health Check를 재검증했습니다. Smart App Control과 NVM 무결성 검증은 변경하지 않았습니다.

프론트엔드: http://localhost:5173 · API: http://localhost:3000/api/health. `npm run dev`는 둘 다 실행하며, 브라우저에서 `/api/health` 요청은 Vite 프록시가 Express로 전달합니다. `npm start`는 백엔드만 실행하고, `npm run build` 이후에는 빌드된 프론트엔드도 http://localhost:3000 에서 제공합니다.

## 환경변수 및 데이터베이스

설정 예시는 [`backend/.env.example`](backend/.env.example)에 있습니다. 필요할 때 `backend/.env`로 복사하고 실제 비밀키를 설정하세요. `PORT`는 서버 포트, `NODE_ENV`는 실행 환경, `DATABASE_PATH`는 백엔드 디렉터리 기준 DB 경로(절대 경로도 가능), `JWT_SECRET`는 JWT 서명 키, `JWT_EXPIRES_IN`은 토큰 및 쿠키 만료 시간(예: `1h`), `APP_ORIGIN`은 브라우저의 정확한 출처, `TRUST_PROXY=1`은 신뢰할 수 있는 역방향 프록시 1단 구성을 뜻합니다. `USE_HTTPS`는 `1`이면 쿠키 Secure 속성과 HTTPS 업그레이드(CSP `upgrade-insecure-requests`, HSTS)를 적용하고 `0`이면 적용하지 않습니다. 비워 두면 운영 모드에서만 `1`입니다. HTTPS 없이 `http://IP:포트`로 접속하는 배포는 반드시 `USE_HTTPS=0`이어야 로그인 쿠키와 정적 파일이 정상 동작합니다. 상태 변경 요청은 `Origin`이 `APP_ORIGIN`과 일치해야 합니다. 개발 모드는 `.env` 없이도 실행되지만 운영 모드는 최소 32자의 무작위 `JWT_SECRET`가 없으면 시작하지 않습니다. 실제 `.env`, 비밀키, SQLite 파일은 Git에서 제외됩니다.

`npm run db:init`은 스키마를 재실행해도 기존 데이터를 지우지 않습니다. `npm run dev`와 `npm start`도 시작 시 스키마를 초기화합니다. `npm run db:seed`는 백엔드 전용 콘텐츠 파일의 공식 스토리 8개를 트랜잭션으로 삽입하고, 재실행하면 기존 공식 스토리를 건너뜁니다. 사용자·플레이 데이터는 지우지 않습니다.

```sh
npm test
npm run build
```

백엔드 테스트는 임시 메모리 SQLite를 사용합니다. 스키마는 [`backend/database/schema.sql`](backend/database/schema.sql)에 있습니다. 개발 기준은 [개발 명세서](THIRD_GUESS_DEVELOPMENT_SPEC_v3.md)입니다. 배포 방법은 아래 [JCloud 배포 절차](#jcloud-배포-절차-ubuntu-인스턴스)를 참고하세요.

초기 Node 24 호환성 검증에서는 당시 의존성 버전을 유지했습니다. 이후 Smart App Control 차단에 대응해 `better-sqlite3`만 제거하고 `node:sqlite`로 전환했으며 bcrypt와 다른 npm 의존성 버전은 유지했습니다. 현재 설치 버전과 시점별 테스트 결과는 [`docs/TEST.md`](docs/TEST.md)에 구분해 기록했습니다.

## 회원 인증 (2단계)

| 화면 | 기능 |
|---|---|
| `/register` | 아이디·닉네임·비밀번호 입력 및 가입 |
| `/login` | 로그인, 일반 로그인 후 `/stories/official` 이동, 보호 페이지에서 돌아갈 경로 복귀, 회원가입 링크 |
| `/mypage` | 로그인 필요, 기본 메뉴인 내 스토리에서 작성 목록·상태·관리 기능 표시 |
| `/mypage/profile` | 내 정보 메뉴, 계정 정보·닉네임·비밀번호 변경 |

API는 `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET/PATCH /api/auth/me`, `PATCH /api/auth/password`입니다. JWT는 `third_guess_token` HttpOnly·SameSite=Lax 쿠키에 저장하고 `USE_HTTPS=1`(운영 모드 기본값)이면 Secure 속성을 적용합니다. 페이지 새로고침 시 `/api/auth/me`로 로그인 상태를 복원합니다. 비밀번호는 bcrypt 해시로만 저장합니다. 로그인·가입·비밀번호 변경에는 15분당 20회 요청 제한을 적용합니다.

브라우저에서 `http://localhost:5173`을 사용하세요. 다른 주소로 접속하면 `APP_ORIGIN`을 그 주소로 설정해야 상태 변경 API가 허용됩니다. 운영 환경은 실제 배포 주소(HTTPS가 없으면 `http://IP:포트`)로 설정하세요. 로그아웃과 비밀번호 변경은 브라우저 쿠키를 지우지만 이미 탈취된 JWT를 만료 전 즉시 폐기하는 기능은 이번 범위에 없습니다.

## 공식 스토리 (3단계)

시드 콘텐츠는 백엔드의 [`officialStories.json`](backend/database/officialStories.json)에만 있습니다. `npm run db:seed`로 등록한 뒤 `/stories/official`에서 검색·난이도/카테고리 필터·정렬·페이지 이동을 사용할 수 있습니다. `/stories/:id`는 사건 설명, 질문, 단서 **제목**만 보여 줍니다. 로그인하면 게임을 시작하거나 기존 진행 세션을 이어갈 수 있습니다.

| 제목 | 난이도 | 카테고리 | 단서 정책 I/A/B | 사건 개요 |
|---|---|---|---|---|
| 늦게 열린 가게 | EASY | DAILY | 4/1/1 | 제시간에 빵을 굽고도 늦게 문을 연 빵집 |
| 비어 있는 우편함 | EASY | LOGIC | 3/1/1 | 집배원 방문 직후에도 비어 있는 우편함 |
| 마지막 방송 | NORMAL | MYSTERY | 2/2/2 | 노래 제목만 보고 경찰에 신고한 진행자 |
| 사라진 예약표 | NORMAL | DAILY | 3/1/2 | 이름이 지워졌지만 예정대로 입장한 이용자 |
| 멈춘 전광판 | HARD | LOGIC | 2/2/1 | 버스가 떠나도 17:40을 표시하는 화면 |
| 두 개의 영수증 | HARD | MYSTERY | 2/1/2 | 한 번 결제했는데 두 장의 종이를 받은 손님 |
| 아무도 누르지 않은 호출 | EXPERT | MYSTERY | 1/1/2 | 빈 병실에서 같은 시각에 남는 호출 기록 |
| 도착하지 않은 기록 | EXPERT | LOGIC | 1/2/1 | 전송 완료인데 보관소에는 없는 관측 파일 |

공개 API는 `GET /api/stories`와 `GET /api/stories/:id`입니다. 목록의 `type`, `difficulty`, `category`, `search`, `sort`, `page`, `limit`를 지원합니다. `sort`는 `latest`, `popular`, `clearRate`; `limit` 최대 50입니다. 비회원도 조회할 수 있고 유효한 로그인 쿠키가 있으면 개인 `liked`, `progressStatus`가 반영됩니다. 잘못된 쿠키는 401입니다. 목록과 상세에는 정답 선택지, 해설, 잠긴 단서 본문을 포함하지 않습니다. 플레이 기록이 생기면 진행 상태와 첫 도전 종료 기준 클리어율이 실제 DB에서 계산됩니다.

## 게임 및 선택형 단서 해금 (4~5단계)

로그인 후 `/stories/:id`에서 게임을 시작하면 `/play/:sessionId`로 이동합니다. 진행 세션은 새로고침·서버 재시작 후 DB에서 복원됩니다. 단서는 제목을 모두 보여 주고, 플레이어가 원하는 카드를 직접 선택해 본문을 해금합니다. 서버는 스토리의 `initial_clue_limit`, `first_wrong_clue_bonus`, `second_wrong_clue_bonus`와 해금 기록으로 남은 기회를 매번 계산합니다. 미사용 기회는 다음 오답 이후에도 이월됩니다.

정답은 최대 3회 제출합니다. 정답이면 즉시 성공, 세 번째 오답이면 실패합니다. 종료 후 `/result/:sessionId`에서 정답·해설·전체 단서·제출 기록·소요 시간을 볼 수 있습니다. 재도전은 별도 세션이며 이전 기록은 유지됩니다. 이미 끝난 스토리를 `POST /api/games`로 다시 시작하려면 409 `RETRY_REQUIRED`를 받으며, 결과 화면의 재도전 버튼을 사용해야 합니다.

| API | 동작 |
|---|---|
| `POST /api/games` | `{storyId}`로 새 세션 생성 또는 진행 세션 반환 |
| `GET /api/games/:id` | 본인 세션과 잠금 상태 조회 |
| `PUT /api/games/:id/clues/:clueId` | 선택한 단서 해금, 같은 단서 재요청은 무료 |
| `POST /api/games/:id/answers` | `{choiceId,requestId}`로 답 제출·판정 |
| `GET /api/games/:id/result` | 종료 후 정답·전체 단서·제출 기록 조회 |
| `POST /api/games/:id/retry` | 종료된 세션에서 새 도전 생성 |

상태 변경은 기존 `APP_ORIGIN` 검사를 거치며 답 제출과 단서 해금에는 요청 제한을 적용합니다. 브라우저는 `crypto.randomUUID()`로 제출 ID를 만들고, 응답 유실 시 같은 ID로 재요청할 수 있습니다. 쓰기는 SQLite `BEGIN IMMEDIATE` 트랜잭션과 기존 UNIQUE/CHECK 제약으로 보호합니다. 공식 점수는 아래 7단계 절을 참고하세요. 게임 응답의 `scoreEarned`는 점수 대상이 아니면(재도전·사용자 스토리) `null`입니다.

## 사용자 스토리 제작 및 게시 (6단계)

로그인 후 `/create`에서 사건·질문·단서·6개 선택지·정답·해설·스토리별 단서 열람 정책을 작성합니다. 난이도를 고르면 기본 정책을 제안하며, 정책을 직접 수정한 뒤에는 난이도 변경만으로 덮어쓰지 않습니다. `현재 난이도 기본값 적용` 버튼으로 다시 적용할 수 있습니다. 미리보기는 작성 중인 데이터만 보여 주고 게임 기록을 만들지 않습니다. `/mypage`의 기본 메뉴인 내 스토리에서 임시저장, 게시, 비공개, 재게시, 삭제를 관리합니다. 기존 `/mypage/stories` 링크는 `/mypage`로 이동합니다. 공개 목록은 `/stories/community`이며 기존 검색·필터·정렬·페이지 이동과 게임 화면을 공유합니다.

| API | 권한과 동작 |
|---|---|
| `POST /api/stories` | 로그인 사용자, COMMUNITY DRAFT 생성 |
| `GET /api/users/me/stories` | 본인이 만든 스토리와 상태·수정 잠금 조회 |
| `GET /api/stories/:id/edit` | 작성자 전용 전체 편집 데이터(정답·단서 본문 포함) |
| `PUT /api/stories/:id` | 작성자 전체 수정; 플레이 이력이 있으면 409 `STORY_LOCKED` |
| `PATCH /api/stories/:id/status` | 작성자 게시·비공개·재게시; 게시 시 전체 검증 |
| `DELETE /api/stories/:id` | 미사용 DRAFT는 실제 삭제, 나머지는 DELETED 소프트 삭제 |
| `GET /api/stories?type=COMMUNITY` / `GET /api/stories/:id` | 게시된 사용자 스토리 공개 조회; 정답·해설·단서 본문 제외 |

게시 조건은 제목 1~80자, 사건 설명 20~3000자, 질문 1~300자, 단서 3~12개(제목 1~60자·본문 1~500자), 서로 다른 선택지 정확히 6개(각 1~300자), 정답 1개, 해설 1~2000자입니다. I/A/B는 각각 1~12 정수이며 `I < 단서 수`, `I+A+B <= 단서 수`를 만족해야 합니다. 임시저장은 제목만 필수이며 게시 조건은 게시 시 서버에서 확인합니다. 서버 관리 필드인 `authorId`, `type`, `status`를 요청 본문으로 지정하면 거절합니다. 사용자 콘텐츠는 React에서 일반 텍스트로 렌더링하며 HTML 렌더링·외부 이미지 URL을 지원하지 않습니다.

한 번이라도 플레이 세션이 생성되면 사건 내용·단서·선택지·정답·정책은 수정할 수 없습니다. 비공개 또는 소프트 삭제해도 기존 진행 세션과 결과는 유지되고 새 시작·재도전은 막힙니다. 작성자는 자신의 스토리를 플레이할 수 없으며 사용자 스토리에서는 공식 점수 기록을 만들지 않습니다. 스키마 변경과 새 의존성은 없습니다.

## 점수·랭킹·좋아요·플레이 기록 (7단계)

기존 9개 테이블의 `score_records`, `story_likes`를 사용하며 스키마 변경과 새 의존성은 없습니다.

**공식 점수.** 공식 스토리의 **첫 도전**(`attempt_no=1`)이 끝나면 정답 제출과 같은 `BEGIN IMMEDIATE` 트랜잭션에서 `score_records`에 한 번 기록합니다. 점수 = 기본 점수(1회 성공 100, 2회 70, 3회 40, 실패 0) × 난이도 배율(EASY 1, NORMAL 1.5, HARD 2, EXPERT 2.5)입니다. 실패도 0점으로 기록되어 랭킹에 참여합니다. 재도전과 사용자 스토리는 점수가 없습니다(`scoreEarned: null`). 같은 `requestId` 재전송은 저장된 응답을 재사용하고, `UNIQUE(session_id)`·`UNIQUE(user_id,story_id)`가 중복 기록을 막습니다. 점수 저장이 실패하면 세션 상태와 제출 기록도 함께 롤백됩니다.

**점수 기능 이전 기록.** 7단계 이전에 끝난 공식 첫 도전에는 점수 행이 없습니다. `npm run db:backfill-scores`는 세션 기록으로 점수를 계산해 빠진 행만 추가하며, 기존 행을 바꾸지 않고 반복 실행해도 중복되지 않습니다. 실제 DB에 실행하기 전에 백업하세요.

| API | 권한과 동작 |
|---|---|
| `GET /api/rankings?page&limit` | 비회원 가능. 점수 합계 내림차순 → 점수 대상 성공 수 내림차순 → 사용자 ID. 로그인 시 `myRank`, `me` 포함 |
| `PUT /api/stories/:id/like` | 로그인 사용자. 공개 스토리만, 자기 사용자 스토리는 403. 반복 요청해도 1개 |
| `DELETE /api/stories/:id/like` | 로그인 사용자. 좋아요 취소, 반복 요청 안전 |
| `GET /api/users/me/history?status&page&limit` | 본인 세션만. `IN_PROGRESS`/`CLEARED`/`FAILED` 필터, 상태별 개수, 세션별 점수 |
| `GET /api/users/me/stats` | 본인 총점·순위·해결한 사건 수(재도전 포함 고유 스토리)·첫 도전 클리어율·제작 스토리 수 |

| 화면 | 기능 |
|---|---|
| `/ranking` | 순위표, 점수 규칙 안내, 로그인 시 내 순위 강조 |
| `/mypage/history` | 기록 요약 카드, 상태 필터, 이어하기·결과 보기 |
| `/stories/:id` | 좋아요 토글, 플레이 수·첫 도전 클리어율, 공식 사건의 시도별 점수 안내 |
| `/play/:id`, `/result/:id` | 점수 대상 여부 안내, 결과 화면의 공식 점수 |

목록의 `인기순` 정렬은 실제 좋아요 수를 사용합니다. 내 스토리 카드에는 플레이 수와 좋아요 수가 표시됩니다.

## 화면 이동 및 직접 검증 (2026-12-03)

비로그인 상단바에는 회원가입 대신 로그인 링크만 두고, 회원가입 링크는 로그인 화면에 유지했습니다. 로그인 후 상단바에는 공식 스토리·사용자 스토리·사용자 정보·로그아웃을 표시합니다(7단계에서 랭킹 추가). 사용자 스토리 목록 화면의 `새 스토리 제작` 버튼은 유지했습니다. 사용자 정보에 들어갈 때마다 기본 메뉴는 내 스토리이며, 내 정보 탭에서 닉네임과 비밀번호를 변경할 수 있습니다. 기존 색상·글꼴·버튼 스타일을 재사용합니다.

사용자 직접 기능 검증은 **23개 중 20개 완료**로 보고됐습니다. 다음 3개는 사용자 직접 검증 기준으로 **미검증**입니다: 로그인 후 상단바 스토리 제작 버튼 제거, UI 개선 이후 자동화 테스트 전체 통과, PC 및 모바일 반응형 UI. 이 중 자동화 테스트는 이번 문서 정리에서 별도로 다시 실행해 **45/45 통과**했습니다. 사용자 직접 검증 완료 항목 20개의 개별 명칭과 기기·브라우저 조건은 제공되지 않아 항목별 결과로 확장하지 않습니다.

**2026-12-20 추가 확인:** 사용자가 PC에서 로그인한 뒤 상단바가 공식 스토리·사용자 스토리·랭킹·사용자 정보·로그아웃뿐인 것(제작 버튼 없음)을, 휴대폰에서 화면 배치에 문제가 없는 것을 직접 확인했습니다. 자동화 테스트 항목은 같은 날 `npm test` 60/60 통과로 확인했습니다.

## Windows Smart App Control 대응: 내장 SQLite

2026-12-02에 서명되지 않은 `better-sqlite3` 네이티브 모듈이 Windows Smart App Control에 차단됐습니다. 현재 백엔드는 Node.js 내장 `node:sqlite`의 `DatabaseSync`를 사용합니다. 새 npm SQLite 패키지는 없고 `bcrypt`은 그대로 사용합니다. [호환 어댑터](backend/src/config/sqliteAdapter.js)는 기존 서비스의 `prepare/run/get/all`, `exec`, `pragma`, `close`, `transaction(callback).immediate()`만 제공합니다. 쓰기는 `BEGIN IMMEDIATE`·`COMMIT`·실패 시 `ROLLBACK`으로 처리하며 비동기/중첩 트랜잭션은 거절합니다. `allowExtension:false`로 확장 로딩을 허용하지 않습니다. 인증의 중복 입력 처리는 `node:sqlite`의 확장 오류 코드 2067(UNIQUE)만 HTTP 409로 변환합니다.

기존 DB의 WAL까지 포함하는 SQLite 백업을 `backend/database/phase-node-sqlite-backup-20261202.db`에 만들었습니다. 백업과 실제 DB는 `.gitignore`의 `*.db`, `*.db-wal`, `*.db-shm` 규칙으로 Git에서 제외됩니다. 원본·백업·검증 복사본의 9개 테이블, 행 개수, 사용자 ID·비밀번호 해시 비교값이 일치했고 `integrity_check=ok`, 외래키 위반 0건이었습니다. 기존 `schema.sql`은 변경하지 않았습니다. 상세 결과는 [docs/TEST.md](docs/TEST.md)에 있습니다.

Windows PowerShell에서는 위 Node 24 직접 경로를 PATH에 둔 다음 저장소 루트에서 `& "$node24\npm.cmd" install --offline --no-audit --no-fund`, `& "$node24\npm.cmd" run db:init`, `& "$node24\npm.cmd" run db:seed`, `& "$node24\npm.cmd" test`, `& "$node24\npm.cmd" run build`, `& "$node24\npm.cmd" run dev`를 순서대로 실행할 수 있습니다. 실제 `npm install`에는 네트워크가 필요할 수 있으므로 오프라인 옵션은 로컬 캐시가 있을 때만 사용하세요. 기존 DB에 `db:init`/`db:seed`를 다시 실행해도 테이블 또는 공식 스토리를 초기화하지 않습니다. 개발 서버는 `http://localhost:3000/api/health`와 Vite 프록시 `http://localhost:5173/api/health`로 확인합니다.

## JCloud 배포 절차 (Ubuntu 인스턴스)

Express가 빌드된 프론트엔드(`frontend/dist`)와 API를 같은 포트에서 함께 제공하므로 프로세스는 하나만 실행합니다. 아래 `<IP>`, `<PORT>`는 브라우저에서 접속하는 외부 주소와 포트입니다.

아래 1~5단계와 systemd 등록은 [`deploy/jcloud-setup.sh`](deploy/jcloud-setup.sh)가 한 번에 수행합니다. 다시 실행해도 기존 DB와 `.env`(JWT 비밀키)는 유지됩니다.

```powershell
# 로컬(Windows): main 브랜치 소스를 압축해 인스턴스로 업로드 (비공개 저장소여도 동작)
git archive --format=tar.gz --prefix=three-guess/ -o "$env:TEMP\third-guess.tar.gz" main
scp -i <키파일.pem> -P <SSH포트> "$env:TEMP\third-guess.tar.gz" ubuntu@<IP>:~/
```

```sh
# 인스턴스: 압축 해제 후 실행 (두 번째 인자는 서버가 내부에서 듣는 포트, 1024 미만이면 자동으로 권한 부여)
tar xzf ~/third-guess.tar.gz -C ~
bash ~/three-guess/deploy/jcloud-setup.sh http://<IP>:<PORT> 3000
```

수동으로 진행할 때의 순서는 다음과 같습니다.

```sh
# 1. 빌드 도구와 Node.js 24 (bcrypt 네이티브 빌드에 build-essential, python3 필요)
sudo apt-get update && sudo apt-get install -y git build-essential python3
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.nvm/nvm.sh && nvm install 24 && node --version   # v24.22.3 이상

# 2. 코드 받기, 설치, 테스트, 빌드
git clone https://github.com/siuu0o/third-guess.git three-guess && cd three-guess
npm ci && npm test && npm run build

# 3. 운영 환경변수 (backend/.env, Git에 포함하지 않음)
cat > backend/.env <<EOF
PORT=3000
NODE_ENV=production
DATABASE_PATH=./database/game.db
JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRES_IN=1h
APP_ORIGIN=http://<IP>:<PORT>
TRUST_PROXY=0
USE_HTTPS=0
EOF

# 4. DB 초기화와 공식 스토리 등록 (재실행해도 기존 데이터 유지)
npm run db:init && npm run db:seed

# 5. 실행 확인
npm start   # 다른 터미널에서: curl http://localhost:3000/api/health
```

서버를 계속 실행하려면 systemd 서비스로 등록합니다. `User`, `WorkingDirectory`, Node 경로(`which node`)는 인스턴스에 맞게 바꿉니다.

```ini
# /etc/systemd/system/third-guess.service
[Unit]
Description=THE THIRD GUESS
After=network.target

[Service]
User=ubuntu
WorkingDirectory=/home/ubuntu/three-guess/backend
ExecStart=/home/ubuntu/.nvm/versions/node/v24.22.3/bin/node src/server.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload && sudo systemctl enable --now third-guess
sudo systemctl status third-guess
```

`APP_ORIGIN`이 브라우저 주소창의 출처(스킴·호스트·포트)와 다르면 로그인 등 상태 변경 요청이 403으로 거절됩니다. 코드 갱신은 `git pull && npm ci && npm run build && sudo systemctl restart third-guess` 순서로 합니다.

JCloud 배포 환경에도 Node.js `>=24.22.3 <25`가 필요합니다. 해당 버전 제공 여부는 배포 전에 확인해야 합니다. Node 24.22.3의 내장 SQLite는 SQLite 3.54.1이며 Node 문서상 안정성 단계는 **1.2 Release candidate**입니다. Node 버전 변경 시 DB 호환 테스트를 다시 실행하세요. [Node.js SQLite 문서](https://nodejs.org/download/release/v24.22.3/docs/api/sqlite.html).
