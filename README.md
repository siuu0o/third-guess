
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
- better-sqlite3

### Test

- Vitest
- Supertest

### Deployment

- JCloud

## 개발 명세서

[Development Specification v3](./THIRD_GUESS_DEVELOPMENT_SPEC_v3.md)

## 개발 상태

개발 환경, 회원 인증, 공식 스토리 8개 시드·공개 조회, 핵심 게임·선택형 단서 해금을 구현했습니다. 점수·랭킹은 후속 단계입니다.

## 프로젝트 정보

- 과목: 웹서비스설계
- 구분: 2026학년도 2학기 Term Project

## 구현 범위

React + Vite 화면과 Express API를 분리하고, Vite `/api` 프록시와 SQLite 연결을 구성했습니다. 9개 테이블 스키마를 사용합니다. 회원 인증, 공식 스토리 목록·상세, 게임 시작·이어하기·재도전, 선택형 단서 해금, 3회 정답 제출 및 결과 화면이 동작합니다. 진행 중에는 사용자가 직접 해금한 단서 본문만 서버에서 전송하며, 최초·오답별 열람 개수는 스토리별 DB 정책을 사용합니다.

## 로컬 설치 및 실행

Node.js 22 이상과 npm이 필요합니다. 현재 검증 환경은 Windows 11, Node.js 24.22.3, npm 11.19.1입니다(이전 Node.js 22.23.2, npm 10.9.8에서도 검증). 저장소 루트(`three-guess`)에서 실행합니다.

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

프론트엔드: http://localhost:5173 · API: http://localhost:3000/api/health. `npm run dev`는 둘 다 실행하며, 브라우저에서 `/api/health` 요청은 Vite 프록시가 Express로 전달합니다. `npm start`는 백엔드만 실행하고, `npm run build` 이후에는 빌드된 프론트엔드도 http://localhost:3000 에서 제공합니다.

## 환경변수 및 데이터베이스

설정 예시는 [`backend/.env.example`](backend/.env.example)에 있습니다. 필요할 때 `backend/.env`로 복사하고 실제 비밀키를 설정하세요. `PORT`는 서버 포트, `NODE_ENV`는 실행 환경, `DATABASE_PATH`는 백엔드 디렉터리 기준 DB 경로(절대 경로도 가능), `JWT_SECRET`는 JWT 서명 키, `JWT_EXPIRES_IN`은 토큰 및 쿠키 만료 시간(예: `1h`), `APP_ORIGIN`은 브라우저의 정확한 출처, `TRUST_PROXY=1`은 신뢰할 수 있는 역방향 프록시 1단 구성을 뜻합니다. 상태 변경 요청은 `Origin`이 `APP_ORIGIN`과 일치해야 합니다. 개발 모드는 `.env` 없이도 실행되지만 운영 모드는 최소 32자의 무작위 `JWT_SECRET`가 없으면 시작하지 않습니다. 실제 `.env`, 비밀키, SQLite 파일은 Git에서 제외됩니다.

`npm run db:init`은 스키마를 재실행해도 기존 데이터를 지우지 않습니다. `npm run dev`와 `npm start`도 시작 시 스키마를 초기화합니다. `npm run db:seed`는 백엔드 전용 콘텐츠 파일의 공식 스토리 8개를 트랜잭션으로 삽입하고, 재실행하면 기존 공식 스토리를 건너뜁니다. 사용자·플레이 데이터는 지우지 않습니다.

```sh
npm test
npm run build
```

백엔드 테스트는 임시 메모리 SQLite를 사용합니다. 스키마는 [`backend/database/schema.sql`](backend/database/schema.sql)에 있습니다. 개발 기준은 [개발 명세서](THIRD_GUESS_DEVELOPMENT_SPEC_v3.md)입니다. JCloud 배포는 진행하지 않았습니다.

Node 24 호환성 검증에서는 기존 의존성 버전을 그대로 사용했습니다. 실제 설치 버전 및 테스트 결과는 [`docs/TEST.md`](docs/TEST.md)에 기록했습니다.

## 회원 인증 (2단계)

| 화면 | 기능 |
|---|---|
| `/register` | 아이디·닉네임·비밀번호 입력 및 가입 |
| `/login` | 로그인, 보호 페이지에서 돌아갈 경로 복귀 |
| `/mypage` | 로그인 필요, 닉네임·비밀번호 변경 |

API는 `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET/PATCH /api/auth/me`, `PATCH /api/auth/password`입니다. JWT는 `third_guess_token` HttpOnly·SameSite=Lax 쿠키에 저장하고 운영 모드에서 Secure 속성을 적용합니다. 페이지 새로고침 시 `/api/auth/me`로 로그인 상태를 복원합니다. 비밀번호는 bcrypt 해시로만 저장합니다. 로그인·가입·비밀번호 변경에는 15분당 20회 요청 제한을 적용합니다.

브라우저에서 `http://localhost:5173`을 사용하세요. 다른 주소로 접속하면 `APP_ORIGIN`을 그 주소로 설정해야 상태 변경 API가 허용됩니다. 운영 환경은 실제 HTTPS 주소로 설정하세요. 로그아웃과 비밀번호 변경은 브라우저 쿠키를 지우지만 이미 탈취된 JWT를 만료 전 즉시 폐기하는 기능은 이번 범위에 없습니다. 게임·랭킹은 아직 구현되지 않았습니다.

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

상태 변경은 기존 `APP_ORIGIN` 검사를 거치며 답 제출과 단서 해금에는 요청 제한을 적용합니다. 브라우저는 `crypto.randomUUID()`로 제출 ID를 만들고, 응답 유실 시 같은 ID로 재요청할 수 있습니다. 쓰기는 SQLite `BEGIN IMMEDIATE` 트랜잭션과 기존 UNIQUE/CHECK 제약으로 보호합니다. 점수 계산과 `score_records`·랭킹은 이번 범위에서 제외했습니다. 게임 응답의 `scoreEarned`는 **미계산을 뜻하는 `null`**이며, 이후 점수 계산에 필요한 최초/재도전 번호·시도 기록·종료 시각은 보존됩니다.
