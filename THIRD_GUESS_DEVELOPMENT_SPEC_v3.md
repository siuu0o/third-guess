# THE THIRD GUESS — 개발 실행 명세서 v3

> 세 번의 기회, 하나의 진실.
> 대상: 코드 작성 에이전트 및 프로젝트 개발자
> 제출 마감: 2026-12-18 23:59 KST
> 문서 성격: 구현 지시서. 아래의 요구사항을 실제 코드, 테스트, 실행 가능한 서비스로 완성한다.

## 0. 에이전트 실행 지침

- 이 문서를 프로젝트의 구현 기준으로 사용한다. 기존 저장소가 있으면 먼저 파일 구조, 패키지, Git 상태를 확인하고 기존 사용자 작업을 덮어쓰지 않는다.
- 빈 저장소라면 아래 구조로 프로젝트를 초기화한다. 기존 수업 실습 파일은 참고 자료이며 그대로 게임 서버로 사용하지 않는다.
- 계획이나 화면 목업만 작성하고 종료하지 말고, 프론트엔드·API·SQLite를 연결하여 실제 기능을 구현한다. 가짜 성공 응답, 하드코딩 통계, 미연결 버튼, TODO만 남은 필수 기능을 완료로 간주하지 않는다.
- 단계별로 실행 및 테스트하고 발견된 오류를 수정한다. 테스트하지 않은 기능은 통과했다고 기록하지 않는다.
- 별도 질문 없이 본 문서의 기본값을 사용한다. 단, 외부 계정·JCloud SSH 정보·도메인 등 실제로 필요한 비밀정보는 추측하지 않는다. 배포 접근 권한이 없다면 로컬 검증 및 재현 가능한 배포 안내까지 완료하고 실제 배포는 미검증으로 기록한다.
- 기존 파일 `server.js`, `index.html`, `README.md`는 9주차 검색·정렬·페이징 실습 자료다. 기존 데이터는 메모리 배열이므로 실제 SQLite 쿼리로 대체한다. 참고한 부분과 변경 이유를 기록한다. `03_보고서작성양식.docx`는 이전 JWT 게시판 과제 양식으로, Term Project의 의무 양식이 아니다.
- 사용자 확정 사항: 바다거북 스프 형식의 추리 게임, 최대 3회 정답 제출, 공식/사용자 스토리 분리, 사용자 직접 제작 및 관리자 승인 없는 즉시 게시, 최소 애니메이션, 플레이어가 열람할 단서를 직접 선택하고 오답마다 추가 열람 기회 획득, 난이도 및 스토리별로 초기/오답별 열람 개수를 개별 설정.
- 구현 기본값(기획 단계에서 제안한 사항): 6지선다, 정답 1개, 시간 제한 없음, 단서 3~12개(제목 공개, 본문 잠금), 난이도별 기본값 및 스토리별 열람 정책(4.2 참조), 첫 공식 도전만 점수 반영, 다크 테마, 사용자 제작 콘텐츠 수정 잠금, 아래 기술 스택. 별도 변경 요청 전까지 이 값으로 구현한다.

## 1. 서비스 개요 및 범위

수평적 사고 퀴즈를 혼자 즐길 수 있는 브라우저 서비스. 사용자가 사건 설명과 단서를 읽고 정답을 추론한다. 공식 문제를 해결하면 점수를 받고 랭킹에 참여하며, 커뮤니티에서는 직접 문제를 제작하고 다른 회원과 공유한다. 기존 유명 문제의 문구를 복제하기보다 독자적인 문제를 제공한다.

### 1.1 MVP 필수

- 회원가입, 로그인, 로그아웃, 내 정보 조회
- 공식 및 사용자 스토리 목록/상세, 검색/필터/정렬/페이지네이션
- 게임 시작/이어하기, 선택형 단서 열람, 최대 3회 제출, 성공/실패, 해설, 재도전
- 사용자 스토리 작성/임시 저장/미리보기/즉시 게시/수정/비공개/삭제
- 본인 데이터 권한, 서버 검증, DB 영속성, 원자적 처리, 자동화 테스트
- 실제 프론트엔드와 API 연동, 실행 README, JCloud 배포 준비

### 1.2 완성도 기능 (MVP 완료 후 구현)

- 공식 점수와 랭킹, 좋아요와 클리어율, 마이페이지, 플레이 이력, 닉네임 및 비밀번호 변경
- 모바일 반응형, 접근성, 오류 및 로딩 상태, 실제 시드 콘텐츠 8개

### 1.3 범위 제외

실시간 멀티플레이, WebSocket, 게임 엔진, 3D, Canvas, AI 정답 판정, 결제, 관리자 승인, 이미지 업로드, 댓글, 신고, 북마크, 별도 유료/보너스 힌트, 업적. 신고/운영 관리 기능은 공개 서비스로 확장할 때 필요할 수 있으나 이번 과제에서는 제외한다. 비공개 또는 제한된 수업 시연 운영을 전제로 한다.

## 2. 기술 및 개발 환경

| 구분 | 선택 |
|---|---|
| OS | Windows/macOS 로컬, JCloud Linux (실제 환경 확인) |
| 런타임 | Node.js 24.22.3 이상 25 미만, npm 11.19.1 검증 |
| 프론트 | React, Vite, JavaScript, React Router, Lucide React, CSS |
| 백엔드 | Node.js, Express, JavaScript (ESM으로 통일) |
| DB | SQLite, Node.js 내장 `node:sqlite` (`DatabaseSync`) |
| 인증 | JWT, bcrypt, 동일 출처 HttpOnly 쿠키 |
| 보안 | helmet, express-rate-limit, cookie-parser, dotenv |
| 테스트 | Vitest, Supertest, 테스트 전용 SQLite DB |
| 협업/도구 | Git, GitHub, VS Code, Postman, Chrome DevTools, DB Browser for SQLite |
| 배포 | JCloud, Express 정적 서빙, Nginx 역방향 프록시, PM2 |

호환 가능한 버전을 선택해 package-lock.json을 커밋하고 실제 Node/npm 버전을 README에 기록한다. 최신 버전이라는 이유만으로 기존 호환성을 깨지 않는다. 개발 시 Vite의 `/api` 프록시를 `http://localhost:3000`으로 설정한다. 운영 시 동일 출처 Express가 React 빌드 결과물을 제공한다. API는 항상 상대 경로 `/api`로 호출한다. Windows 11 Smart App Control이 서명되지 않은 `better_sqlite3.node`를 차단하여 2026-12-02에 `node:sqlite`로 전환했다. DB 스키마와 게임 규칙은 유지한다. JCloud 배포 환경에도 Node.js 24.22.3 이상 25 미만을 설치해야 하며, 제공 가능 여부는 배포 전에 확인한다. `node:sqlite`는 Node 24에서 Stability 1.2(Release candidate)이므로 Node 버전 변경 시 회귀 테스트를 다시 실행한다.

### 2.1 초기 설정 예시

```sh
# 빈 프로젝트에서만 실행
npm create vite@latest frontend -- --template react
cd frontend
npm install
npm install react-router-dom lucide-react
cd ..
mkdir backend
cd backend
npm init -y
npm install express bcrypt jsonwebtoken dotenv helmet express-rate-limit cookie-parser
npm install -D vitest supertest nodemon
```

루트에 npm workspaces 또는 명시적 스크립트로 `npm run dev`, `npm run build`, `npm test`, `npm run db:init`, `npm run db:seed`, `npm start`를 제공한다. 실제 구현에 맞게 의존성 설치 명령 및 실행 경로를 README에 명시한다. 개발 서버와 API 서버를 함께 실행할 수 있도록 구성한다.

### 2.2 환경변수

`backend/.env.example` (실제 키는 커밋 금지)

```dotenv
PORT=3000
NODE_ENV=development
DATABASE_PATH=./database/game.db
JWT_SECRET=replace-with-random-secret
JWT_EXPIRES_IN=1h
APP_ORIGIN=http://localhost:5173
TRUST_PROXY=0
```

운영 환경은 APP_ORIGIN을 실제 HTTPS 주소로 설정한다. DB 경로는 백엔드 기준으로 해석하거나 절대 경로를 사용한다. 개발용 기본 비밀키를 운영에서 사용하면 실행을 거절한다. `.gitignore`: node_modules, dist, .env, .env.*, *.db, *.db-wal, *.db-shm, coverage, 로그 및 OS 임시 파일. `.env.example`은 예외로 추적한다.

## 3. 아키텍처 및 저장소 구조

브라우저(React) → HTTP JSON REST API(Express) → 서비스 계층(업무 규칙/트랜잭션) → SQLite. 프론트는 표시·입력만 담당하고 서버가 권한·정답·점수·시도 횟수의 최종 권한을 갖는다.

```text
third-guess/
  package.json
  package-lock.json
  frontend/
    public/images/              # 로컬 정적 이미지, 카테고리별 기본 이미지
    src/
      api/                     # client, authApi, storyApi, gameApi, rankingApi
      components/
        common/                # Header, Footer, Modal, Pagination, ErrorState
        story/                 # StoryCard, StoryFilter, StoryForm
        game/                  # ClueList, AnswerChoice, AttemptCounter, GameResult
      context/AuthContext.jsx
      pages/                   # 아래 페이지 명세 참조
      styles/                  # global.css, variables.css
      App.jsx
      main.jsx
    vite.config.js
    package.json
  backend/
    src/
      config/database.js
      routes/                  # auth, stories, games, rankings, users
      controllers/
      services/                # authService, storyService, gameService, scoreService
      middleware/              # authenticate, validate, errorHandler, csrf/origin
      utils/
      app.js                   # createApp(db): 테스트 가능한 앱, listen 없음
      server.js                # 환경 로드 및 listen
    database/
      schema.sql
      seed.js
      officialStories.json
    tests/                     # auth, stories, games, rankings, transactions
    .env.example
    package.json
  docs/
    ERD.md
    API.md
    TEST.md
    AI_USAGE.md
    DEPLOY.md
  .gitignore
  README.md
```

## 4. 게임 규칙 (서버 필수 검증)

1. 비회원은 공개 목록 및 기본 상세 조회 가능. 로그인해야 플레이/제작/좋아요 가능.
2. 공개된 스토리만 새 게임 시작 가능. 자신의 커뮤니티 스토리는 제작 미리보기만 허용하고 실제 플레이/통계/좋아요에서는 제외한다(추가 구현 기본값).
3. 사용자·스토리 조합당 진행 중 세션 최대 1개. 게임 시작 중복 호출은 기존 진행 세션 반환.
4. 사건 설명과 모든 단서의 제목만 처음부터 제공한다. 단서 본문은 플레이어가 직접 선택해 해금한다. 시간 제한 없음. 상세 규칙은 4.2 참조.
5. 정답은 6개 선택지 중 하나. 정답은 정확히 하나. 선택지를 제출할 때만 시도 횟수 증가.
6. 오답이면 기회 1회 소모, 최대 3회. 같은 선택지 재제출은 거절하며 기회 소모 없음. 입력 오류도 기회 소모 없음.
7. 정답이면 즉시 CLEARED. 세 번째 유효 제출도 정답이면 성공. 세 번째 오답이면 FAILED.
8. 종료 후 추가 제출 금지. 종료 이후에만 정답 및 해설을 공개한다.
9. 새로고침·재로그인에도 기존 진행 상태 및 오답 기록 유지. 이어하기는 DB의 세션을 조회한다.
10. 재도전은 종료된 세션에 대해 새 세션을 생성한다. 이미 진행 중인 세션이 있다면 반환한다. 과거 이력은 변경하지 않는다.
11. 비공개/삭제된 스토리는 새 도전·재도전 금지. 기존 진행 중 세션 및 종료 기록은 열람/완료 가능.
12. 사용자 스토리는 공식 점수 미지급. 공식 점수는 첫 번째 도전의 종료 결과만 반영. 첫 도전 실패 시에도 0점 기록 저장. 재도전에서 정답을 맞혀도 점수 없음.

```mermaid
stateDiagram-v2
  [*] --> IN_PROGRESS: 게임 시작
  IN_PROGRESS --> IN_PROGRESS: 오답 + 남은 기회 / 스토리별 단서 한도 증가
  IN_PROGRESS --> CLEARED: 정답
  IN_PROGRESS --> FAILED: 3회 오답
  CLEARED --> [*]
  FAILED --> [*]
```

미도전은 세션이 없는 상태이며 DB 세션 상태값이 아니다. 세션 종료 후 남은 제출 가능 횟수는 UX에서 0으로 표시하고 실제 사용 횟수는 별도로 표시한다.

### 4.1 점수 및 랭킹

| 성공 시도 | 기본 점수 |
|---|---:|
| 1 | 100 |
| 2 | 70 |
| 3 | 40 |
| 실패 | 0 |

| 난이도 | 배율 |
|---|---:|
| EASY | 1 |
| NORMAL | 1.5 |
| HARD | 2 |
| EXPERT | 2.5 |

점수 = 기본 점수 × 난이도 배율. 정수 결과. 예: NORMAL 2회 성공 = 105점. 공식 첫 도전은 `attempt_no=1`로 식별한다. 랭킹은 점수 합계 내림차순, 점수 대상 공식 성공 사건 수 내림차순, 사용자 ID 오름차순. 순위는 이 순서의 일련번호. 재도전은 개인 기록에만 반영한다. 클리어율은 첫 도전 종료 건수 중 성공 비율 ×100(소수점 1자리), 종료 기록이 없으면 null 및 UI `—`. 작성자 미리보기는 집계 제외.

### 4.2 선택형 단서 열람 (MVP 필수)

- 스토리마다 단서 3~12개를 허용한다(구현 기본 범위). 최초에는 모든 제목만 보이며 본문은 공개하지 않는다. 제작자는 단서를 추가/삭제하고 제목·본문을 입력한다.
- 난이도별 기본 정책(추천값, 강제 아님):

| 난이도 | 권장 단서 수 | 최초 I | 첫 오답 A | 둘째 오답 B | 최대 열람 |
|---|---:|---:|---:|---:|---:|
| EASY | 6 | 4 | 1 | 1 | 6 |
| NORMAL | 6 | 2 | 2 | 2 | 6 |
| HARD | 8 | 2 | 2 | 1 | 5 |
| EXPERT | 10 | 1 | 1 | 2 | 4 |

- 공식 시드와 사용자 제작 스토리 모두 `cluePolicy: {initial, afterFirstWrong, afterSecondWrong}`를 스토리별로 저장한다. 난이도는 기본값 선택에만 사용하며 실행 중에는 저장된 정책만 참조한다. 같은 난이도라도 설정이 다를 수 있다.
- 제작 UI는 난이도별 기본값 적용 버튼과 각 수치 직접 입력을 제공한다. 난이도 변경으로 이미 수정한 정책이나 단서를 자동 덮어쓰지 않는다. 신규 작성 시 선택 난이도 기본값을 제안하며 명시적 적용으로 변경한다.
- 게시 검증: N=실제 단서 수(3~12), I/A/B는 정수, 1<=I<N, A>=1, B>=1, I+A+B<=N. 최대 열람 수가 N보다 작아도 허용한다. 기본값 적용 후 단서 수와 충돌하면 입력 오류를 표시하고 게시를 차단한다. 임시 저장에서는 총합 검사를 유예하되 정수 및 1~12 범위를 검사한다. 정책 누락 시 생성에서 난이도 기본값을 채우고 이후 조회/수정 시 저장값을 유지한다.
- 진행 중 오답 수 W는 attempts_used와 같다. 누적 열람 한도 L=min(N, I + (W>=1 ? A : 0) + (W>=2 ? B : 0)). 남은 열람 기회 R=max(0,L-U), U=현재 세션의 고유 해금 단서 수. 미사용 기회는 이월한다. 예: HARD 기본값에서 처음 1개 열람 후 첫 오답이면 R=3, 둘째 오답 이후 누적 한도는 5개.
- 플레이어가 자유롭게 단서를 선택한다. 순서 강제 및 무작위 공개 없음. 이미 열린 단서 재확인은 무료이며 새로고침 후에도 유지된다.
- 정답 제출 전 모든 기회를 사용할 필요는 없다. 유효한 첫째·둘째 오답만 각각 A/B를 추가한다. 잘못된 입력, 중복 요청은 한도를 증가시키지 않는다. 정답 또는 세 번째 오답 시 종료하며 추가 해금을 금지하고 결과 API에서 전체 단서와 해설을 공개한다(해금 기록 생성 없음).
- 별도 점수 차감 없음. 재도전은 빈 해금 기록과 해당 스토리의 I로 시작한다. 최초 세션 생성 이후 정책 및 단서 변경 금지(기존 스토리 잠금 규칙 적용). 서버에서만 한도 계산 및 권한 검사.
- 게임 API는 `cluePolicy`, `totalClues`, `clueLimit`, `remainingClueUnlocks`를 제공하고 유효한 첫째·둘째 오답 응답은 `additionalClueUnlocks`에 실제 한도 증가분을 반환한다. 종료 또는 정답은 증가분 0, 잔여 기회 0. UI는 고정 수치 대신 응답값을 사용한다.

## 5. 스토리 제작 및 정책

### 5.1 구성 및 입력 제약

| 필드 | 게시 기준 |
|---|---|
| title | 공백 제거 후 1~80자 |
| description | 20~3000자 |
| question | 1~300자 |
| category | MYSTERY, PSYCHOLOGY, CRIME, HORROR, SF, DAILY, TWIST, LOGIC, OTHER |
| difficulty | EASY, NORMAL, HARD, EXPERT |
| clues | 3~12개, 각 {title,content}; 제목 1~60자(스토리 내 중복 금지), 본문 1~500자 |
| cluePolicy | initial, afterFirstWrong, afterSecondWrong; 4.2 게시 검증 적용 |
| choices | 정확히 6개, 각 1~300자, 공백 정리 후 서로 다른 텍스트 |
| correctChoiceIndex | 0~5 정수, 정확히 1개 지정 |
| explanation | 1~2000자 |
| thumbnail | 서버에서 제공하는 이미지 키(허용 목록), 없으면 카테고리 기본 이미지 |

길이와 개수는 구현 기본값. 임시 저장은 제목만 필수로 하되 입력값이 존재하면 자료형 및 최대 길이를 검증한다. 게시에서 모든 필수 조건을 검사한다. 사용자 입력은 plain text로 처리한다. 외부 URL 이미지, HTML 렌더링, 파일 업로드는 제외한다.

### 5.2 게시 상태와 수정 정책

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PUBLISHED: 작성자 게시
  DRAFT --> DELETED: 삭제
  PUBLISHED --> PRIVATE: 숨김
  PRIVATE --> PUBLISHED: 재공개
  PUBLISHED --> DELETED: 삭제
  PRIVATE --> DELETED: 삭제
```

- 관리자의 승인/검토는 없다. 작성자가 게시 버튼을 누르면 즉시 커뮤니티에 공개한다.
- DRAFT/PRIVATE는 작성자만 편집용 조회 가능. DELETED는 수정 및 복원 불가.
- 작성자만 자신의 COMMUNITY 스토리 수정/상태 변경/삭제 가능. OFFICIAL은 시드 데이터로 관리하고 회원 API로 변경 금지.
- 세션이 한 건이라도 존재하면 문제 본문, 제목, 카테고리, 난이도, 단서 열람 정책, 단서, 선택지, 정답, 해설 수정 금지(409 STORY_LOCKED). 비공개/삭제는 허용한다. 이렇게 하면 별도 버전 테이블 없이 기존 게임의 내용과 정답을 보존할 수 있다.
- 플레이 기록이 없는 DRAFT는 실제 삭제 가능. 그 외 삭제는 DELETED 소프트 삭제로 처리하여 이력 보존.
- 수정 잠금 확인과 스토리 갱신을 동일 트랜잭션에서 처리한다. 세션 생성과 동시에 수정되는 경쟁 상태를 방지한다.
- 좋아요는 로그인한 비작성자만 공개 스토리에 등록 가능. 사용자별 한 번, 취소 가능. PUT 반복 요청은 멱등 처리.
- 게시 전 미리보기는 작성 중인 로컬 데이터로만 진행하고 실제 세션이나 점수를 생성하지 않는다.

## 6. DB 설계

SQLite 연결마다 `PRAGMA foreign_keys=ON`, 적절한 busy_timeout 설정. 파일 DB에는 WAL 모드 권장. UTC ISO 8601 문자열로 날짜 저장하고 UI에서 로컬 시간 변환. 모든 SQL 입력은 파라미터 바인딩 사용.

```mermaid
erDiagram
  USERS ||--o{ STORIES : authors
  USERS ||--o{ GAME_SESSIONS : plays
  USERS ||--o{ STORY_LIKES : likes
  USERS ||--o{ SCORE_RECORDS : earns
  STORIES ||--o{ CLUES : contains
  STORIES ||--o{ CHOICES : contains
  STORIES ||--o{ GAME_SESSIONS : played
  STORIES ||--o{ STORY_LIKES : receives
  STORIES ||--o{ SCORE_RECORDS : rewards
  GAME_SESSIONS ||--o{ ANSWER_ATTEMPTS : records
  GAME_SESSIONS ||--o{ CLUE_UNLOCKS : unlocks
  CLUES ||--o{ CLUE_UNLOCKS : revealed_in
  GAME_SESSIONS ||--o| SCORE_RECORDS : generates
  CHOICES ||--o{ ANSWER_ATTEMPTS : selected
```

### 6.1 스키마 명세 (9개 테이블)

| 테이블 | 컬럼 |
|---|---|
| users | id PK, username UNIQUE NOT NULL, nickname UNIQUE NOT NULL, password_hash NOT NULL, created_at, updated_at |
| stories | id PK, author_id FK nullable, type, title, description, question, category, difficulty, initial_clue_limit INTEGER NOT NULL, first_wrong_clue_bonus INTEGER NOT NULL, second_wrong_clue_bonus INTEGER NOT NULL, explanation, thumbnail nullable, status, created_at, updated_at, published_at nullable |
| clues | id PK, story_id FK, title NOT NULL, content, display_order |
| clue_unlocks | session_id FK, clue_id FK, unlocked_at, 복합 PK(session_id,clue_id) |
| choices | id PK, story_id FK, content, display_order, is_correct INTEGER |
| game_sessions | id PK, user_id FK, story_id FK, attempt_no INTEGER, attempts_used INTEGER, status, started_at, finished_at nullable |
| answer_attempts | id PK, session_id FK, choice_id FK, attempt_number INTEGER, is_correct INTEGER, request_id TEXT, response_json TEXT, submitted_at |
| story_likes | user_id FK, story_id FK, created_at, 복합 PK(user_id,story_id) |
| score_records | id PK, user_id FK, story_id FK, session_id FK UNIQUE, score INTEGER, created_at, UNIQUE(user_id,story_id) |

### 6.2 필수 DB 제약조건

- 모든 id는 INTEGER PRIMARY KEY. FK 데이터는 기본적으로 삭제 제한; 스토리의 clues/choices는 미사용 임시 스토리 삭제 시 CASCADE 가능. 기존 플레이가 있는 스토리는 삭제 금지.
- stories.type CHECK OFFICIAL/COMMUNITY, status CHECK DRAFT/PUBLISHED/PRIVATE/DELETED. OFFICIAL은 author_id NULL, COMMUNITY는 author_id NOT NULL.
- stories의 세 정책 컬럼은 INTEGER NOT NULL, CHECK(typeof(컬럼)='integer' AND 컬럼 BETWEEN 1 AND 12). 실제 단서 수와 정책 합계의 교차 테이블 검증은 게시/공개 수정 트랜잭션에서 수행한다. 기존 v2 DB가 있으면 기존 스토리에 2/2/2를 채우는 마이그레이션을 적용해 기존 게임 정책을 보존한다.
- choices.is_correct 및 answer_attempts.is_correct CHECK IN (0,1).
- clues와 choices 각각 UNIQUE(story_id,display_order). choices에는 `CREATE UNIQUE INDEX ... ON choices(story_id) WHERE is_correct=1`로 정답 최대 1개 보장. 정확히 1개 및 6개 선택지는 게시 서비스가 검증.
- game_sessions: CHECK attempts_used BETWEEN 0 AND 3, attempt_no >= 1, status IN (IN_PROGRESS,CLEARED,FAILED), UNIQUE(user_id,story_id,attempt_no).
- 진행 세션 제한: `CREATE UNIQUE INDEX uq_active_game ON game_sessions(user_id,story_id) WHERE status='IN_PROGRESS';`
- 상태 일관성: 진행 중은 finished_at NULL 및 attempts_used<3, 성공은 finished_at NOT NULL 및 attempts_used 1~3, 실패는 finished_at NOT NULL 및 attempts_used=3.
- answer_attempts: CHECK attempt_number BETWEEN 1 AND 3, UNIQUE(session_id,attempt_number), UNIQUE(session_id,choice_id), UNIQUE(session_id,request_id). response_json은 멱등 재응답용이며 외부에서 임의 입력받지 않는다.
- clue_unlocks: 복합 PK로 동일 단서 중복 해금 방지, 두 FK는 삭제 제한. 서비스는 세션과 단서의 story_id 일치 및 해금 한도를 쓰기 트랜잭션 내부에서 검증. clues 제목은 스토리별 중복 금지.
- score_records.score >= 0, 동일 사용자·스토리 한 건만 허용. 공식 첫 도전 종료에서만 생성하며 실패도 0점. 서버에서 세션의 user/story 관계 검증.
- 인덱스: stories(type,status,published_at,id), stories(author_id,status), game_sessions(user_id,started_at), game_sessions(story_id,attempt_no,status), story_likes(story_id), score_records(user_id).
- 공개 응답은 명시적 필드 선택으로 구성. `SELECT *` 결과를 그대로 JSON으로 반환하지 않는다.

## 7. API 계약

### 7.1 공통 규약

- `/api` 접두사, JSON, camelCase 응답. DB는 snake_case.
- 인증 필요 요청은 HttpOnly JWT 쿠키 사용. 프론트는 `credentials: 'same-origin'`, 운영 동일 출처. Bearer 방식과 혼용하지 않는다.
- 성공 응답은 아래의 데이터 구조, 오류는 `{ "code": "BAD_INPUT", "message": "입력값을 확인해 주세요." }` 형태. 내부 스택과 SQL 오류는 공개하지 않는다.
- HTTP 200 조회/변경, 201 생성, 204 빈 본문 삭제, 400 입력 오류, 401 인증 실패, 403 소유권 위반, 404 없음/접근 불가, 409 상태·중복 충돌, 429 요청 제한, 500 내부 오류.
- 정답이 틀린 경우 정상 게임 행동이므로 HTTP 200.
- 공개 목록/상세와 랭킹은 비회원도 접근 가능. 그 외 인증 필수. 모든 경로의 숫자 ID는 양의 안전한 정수인지 검증.

### 7.2 인증

| Method | Path | 입력/출력 |
|---|---|---|
| POST | /api/auth/register | username,nickname,password → 201 {user} |
| POST | /api/auth/login | username,password → 200 {user}, Set-Cookie |
| POST | /api/auth/logout | 인증 쿠키 만료 → 204 |
| GET | /api/auth/me | 200 {user} |
| PATCH | /api/auth/me | nickname → 200 {user} |
| PATCH | /api/auth/password | currentPassword,newPassword → 204, 인증 쿠키 제거 |

user = {id,username,nickname,createdAt}. username은 소문자 영문·숫자·밑줄 4~24자, nickname 2~24자, password 최소 8자 및 bcrypt 입력 72바이트 이하. 비밀번호 trim 금지. 중복 계정/닉네임 409. 비밀번호 변경 시 기존 비밀번호 확인. JWT에는 sub, iat, exp, issuer, audience를 포함하고 검증 알고리즘 HS256 고정. 만료 1시간. 로그아웃은 쿠키 제거이며 이미 탈취된 토큰까지 즉시 폐기하는 기능은 범위 밖임을 README에 명시한다.

### 7.3 스토리

| Method | Path | 계약 |
|---|---|---|
| GET | /api/stories | 공개 목록, 아래 쿼리 참조 |
| GET | /api/stories/:id | 공개 기본 상세 (사건 본문/질문/단서 제목만, 단서 본문·정답·해설 제외) |
| POST | /api/stories | COMMUNITY DRAFT 생성, 201 {id,status} |
| GET | /api/stories/:id/edit | 작성자용 전체 편집 데이터(정답 포함) |
| PUT | /api/stories/:id | 작성자 전체 편집 데이터 수정, 200 {id,status} |
| PATCH | /api/stories/:id/status | {status:"PUBLISHED" 또는 "PRIVATE"} |
| DELETE | /api/stories/:id | 실제 삭제/소프트 삭제, 204 |
| PUT | /api/stories/:id/like | 좋아요 설정, 200 {liked:true,likeCount} |
| DELETE | /api/stories/:id/like | 좋아요 취소, 200 {liked:false,likeCount} |

작성 요청 예시:

```json
{
  "title": "마지막 방송",
  "description": "매일 자정 방송을 진행하는 남자가 어느 날 방송을 종료하고 경찰에 신고했다.",
  "question": "남자는 왜 경찰에 신고했을까?",
  "category": "MYSTERY",
  "difficulty": "NORMAL",
  "cluePolicy": {"initial":2,"afterFirstWrong":2,"afterSecondWrong":2},
  "clues": [{"title":"장비 점검","content":"장비는 정상 작동했다."},{"title":"수신 기록","content":"청취자의 문자를 확인했다."},{"title":"문자 내용","content":"문자에는 노래 제목만 있었다."},{"title":"방송 기록","content":"방송은 평소와 같은 음악으로 시작했다."},{"title":"신청곡 목록","content":"해당 노래는 평소 신청곡 목록에 없었다."},{"title":"과거 연락 방식","content":"두 사람은 비상 연락 방식을 합의한 적이 있다."}],
  "choices": ["장비 고장", "방송국 내 사고", "구조 요청 암호", "협박 메시지", "외부 소음", "경찰의 요청"],
  "correctChoiceIndex": 2,
  "explanation": "사전에 합의한 노래 제목이 구조 요청 암호였다.",
  "thumbnail": "mystery"
}
```

POST는 DRAFT로 생성하고 즉시 게시 UX에서는 POST 성공 후 PATCH PUBLISHED 실행. 게시 실패 시 DRAFT 보존 및 편집 화면으로 안내. status/type/authorId 등 서버 관리값 위조 입력은 거절. PUT은 단서와 선택지 전체 교체를 하나의 트랜잭션으로 처리. 게시 상태의 스토리를 수정할 경우 게시 필수 조건도 유지해야 한다.

목록 요청 예시: `GET /api/stories?type=COMMUNITY&page=1&limit=12&sort=popular&difficulty=HARD&category=MYSTERY&search=편지`

- type OFFICIAL/COMMUNITY, page 기본 1, limit 기본 12 최대 50, search 제목/닉네임 검색(최대 100자), category/difficulty 선택 필터.
- sort latest/popular/clearRate, 고정된 SQL 매핑 사용. 동점은 id DESC. clearRate null은 마지막. SQL LIKE 와일드카드 이스케이프. 잘못된 enum/범위 입력은 400.
- 응답 `{items:[{id,title,type,author,difficulty,category,thumbnail,likeCount,clearRate,playCount,publishedAt,liked,progressStatus}],meta:{page,limit,totalCount,totalPages}}`. 비회원 liked=false, progressStatus=NOT_STARTED. 개인 상태는 가장 최근 진행 세션 우선, 없으면 최근 종료 세션 기준. 조회에 인증이 선택적인 경우 쿠키가 없으면 비회원으로 처리하며 잘못된 쿠키의 처리 정책을 일관되게 구현한다.
- playCount는 첫 도전 종료 건수 기준. 클리어율과 동일한 모집단 사용. 초기에는 0과 null을 정확히 표시.

### 7.4 게임

| Method | Path | 계약 |
|---|---|---|
| POST | /api/games | {storyId} → 201 새 세션 또는 200 기존 진행 세션. 기존 종료 세션만 있으면 409 RETRY_REQUIRED |
| GET | /api/games/:id | 자신의 세션 상세 |
| PUT | /api/games/:id/clues/:clueId | 선택한 단서 해금(멱등), 200 {clue:{id,title,content,unlocked:true},clueLimit,remainingClueUnlocks} |
| POST | /api/games/:id/answers | {choiceId,requestId} → 제출 결과 |
| GET | /api/games/:id/result | 종료된 자신의 세션 정답·해설·점수 |
| POST | /api/games/:id/retry | 종료된 자신의 세션 기반으로 새 세션 또는 진행 세션 반환 |

세션 응답 예시:

```json
{
  "id": 25,
  "story": {"id": 101, "title": "마지막 방송", "type": "OFFICIAL", "description": "...", "question": "...", "difficulty": "NORMAL", "clues": [{"id":1,"title":"장비 점검","unlocked":false}], "choices": [{"id":4,"content":"..."}]},
  "status": "IN_PROGRESS",
  "attemptNo": 1,
  "attemptsUsed": 0,
  "remainingAttempts": 3,
  "cluePolicy": {"initial":2,"afterFirstWrong":2,"afterSecondWrong":2},
  "totalClues": 6,
  "clueLimit": 2,
  "remainingClueUnlocks": 2,
  "submittedChoiceIds": [],
  "startedAt": "2026-12-01T00:00:00.000Z"
}
```

예시는 필드 형태만 나타내며 실제 선택지는 6개이며 단서는 스토리별 3~12개(NORMAL 예시에서는 6개). 진행 중 GET은 해금된 단서에만 content 필드를 포함하며 잠긴 단서는 id/title/unlocked:false만 반환. 종료 상태 GET은 해금 기록을 그대로 보존하고 추가 열람 가능 횟수 0을 반환한다. 결과 API에서 전체 단서를 공개한다. PUT 단서 해금은 타인 세션 403, 다른 스토리의 단서 400 INVALID_CLUE, 존재하지 않는 단서 404, 미해금 단서에 대한 한도 초과 409 CLUE_LIMIT_REACHED, 종료 후 요청 409 GAME_FINISHED. 진행 중 이미 해금된 단서에 대한 PUT은 한도가 0이어도 200이며 차감하지 않는다. 새로고침·요청 유실 시 GET 또는 동일 PUT 재호출로 복구한다. 모든 상태/한도는 서버가 계산한다. 정답 제출 requestId는 프론트에서 `crypto.randomUUID()`로 생성하고 같은 요청을 네트워크 재시도할 때 재사용한다. 동일 requestId + 동일 choiceId는 저장된 response_json으로 재응답. 같은 requestId + 다른 choiceId는 409 REQUEST_ID_CONFLICT.

```json
{"isCorrect":false,"status":"IN_PROGRESS","attemptsUsed":1,"remainingAttempts":2,"clueLimit":4,"remainingClueUnlocks":2,"additionalClueUnlocks":2,"scoreEarned":0}
```

```json
{"isCorrect":true,"status":"CLEARED","attemptsUsed":2,"remainingAttempts":0,"remainingClueUnlocks":0,"additionalClueUnlocks":0,"scoreEarned":105}
```

오답 응답 예시는 최초 단서 2개를 모두 해금한 후 첫 오답을 제출한 경우이다.

결과 API: `{sessionId,storyId,title,status,attemptsUsed,attemptNo,correctChoiceId,correctChoiceContent,explanation,scoreEarned,scoreEligible,finishedAt,clues:[{id,title,content}]}`. 종료 전 접근 409 GAME_NOT_FINISHED. 타인 세션은 403, 비공개 스토리라도 기존 세션 소유자는 조회 가능.

### 7.5 사용자 기록 및 랭킹

| Method | Path | 응답 |
|---|---|---|
| GET | /api/rankings | {items:[{rank,userId,nickname,score,clearedCount}],meta,myRank} |
| GET | /api/users/me/history | 본인 세션 이력, 페이지네이션, 진행/종료 구분 |
| GET | /api/users/me/stories | 본인 제작 스토리, 상태/좋아요/잠금 여부 |
| GET | /api/users/me/stats | {score,clearedCount,finishedCount,clearRate,createdStoryCount} |

랭킹은 비회원 가능(myRank=null). 개인 통계의 clearedCount는 고유 해결 스토리 수로 표시하고 clearRate는 첫 도전 종료 기준으로 별도 계산한다. 화면에 기준을 명시한다. 모든 통계는 DB에서 실제 계산한다.

### 7.6 주요 오류 코드

BAD_INPUT/INVALID_CLUE(400), INVALID_CREDENTIALS/TOKEN_REQUIRED/INVALID_TOKEN/TOKEN_EXPIRED(401), FORBIDDEN(403), NOT_FOUND(404), DUPLICATE_USER/DUPLICATE_NICKNAME/GAME_FINISHED/GAME_NOT_FINISHED/DUPLICATE_ANSWER/REQUEST_ID_CONFLICT/STORY_LOCKED/INVALID_STATE/RETRY_REQUIRED/CLUE_LIMIT_REACHED(409), RATE_LIMITED(429), INTERNAL_ERROR(500).

## 8. 트랜잭션 및 보안

### 8.1 정답 처리 알고리즘

```text
인증된 사용자 ID 확보
BEGIN IMMEDIATE
  세션 존재 및 소유권 확인
  requestId 기존 기록 확인 → 동일 요청이면 기존 결과 반환
  세션 상태 IN_PROGRESS 및 attempts_used < 3 확인
  choiceId가 해당 스토리에 속하는지 확인
  이미 제출한 선택지인지 확인
  DB is_correct 조회 및 판정
  attempts_used + 1
  정답이면 CLEARED, 3회 오답이면 FAILED, 아니면 IN_PROGRESS
  종료이고 OFFICIAL이며 attempt_no=1이면 점수 계산 및 score_records 생성
  제출 기록 저장(응답 스냅샷 포함)
  게임 세션 횟수/상태/종료 시각 갱신
COMMIT
응답 반환
오류 발생 시 ROLLBACK 및 적절한 오류 코드
```

`node:sqlite`의 동기 `DatabaseSync`를 사용한다. 호환 어댑터의 `transaction(callback).immediate()`는 `BEGIN IMMEDIATE`·`COMMIT`·오류 시 `ROLLBACK`으로 구현하며 비동기 콜백과 중첩 트랜잭션을 거절한다. 트랜잭션 내부에서 await 하지 않는다. 게임 생성/재도전 시 attempt_no 계산, 진행 세션 확인, 공개 여부 확인을 같은 쓰기 트랜잭션에서 처리한다. 스토리 생성·수정, 게시 검증, 삭제도 관련 행을 원자적으로 처리한다. SQLite의 UNIQUE/CHECK/FK를 최종 방어선으로 사용한다.

### 8.1.1 단서 해금 트랜잭션

```text
BEGIN IMMEDIATE
  세션 존재 및 소유권 확인
  진행 상태 및 단서의 story_id 일치 확인
  이미 해금된 단서이면 기존 본문과 현재 한도 반환
  스토리 정책 I/A/B, 실제 단서 수, clue_unlocks 행 개수와 attempts_used로 4.2의 누적 한도 계산
  한도 소진이면 409 CLUE_LIMIT_REACHED
  clue_unlocks INSERT
  새 해금 개수 및 남은 기회 계산
COMMIT
해금된 단서 본문과 잔여 기회 응답
```

- 정답 제출의 한도 증가분은 변경 전후 4.2 한도 차이로 계산한다. 정답 제출과 단서 해금 모두 BEGIN IMMEDIATE를 사용하여 동시 요청에도 한도 및 종료 상태 일관성 유지. 별도 mutable 카운터를 저장하지 않고 DB 기록에서 계산한다.
- 오답 응답은 트랜잭션 완료 시점의 clueLimit/remainingClueUnlocks를 함께 반환한다. 멱등 재응답은 과거 스냅샷일 수 있으므로 프론트에서 세션 GET으로 최신 상태를 동기화한다. 성공·실패 응답의 남은 단서 기회는 0.

### 8.2 보안 체크리스트

- bcrypt 해시만 저장, 평문 비밀번호·JWT 비밀키 로그 금지.
- JWT 서명/만료/issuer/audience/sub 검증, 비밀키 충분한 무작위성, 운영 HTTPS. 쿠키 HttpOnly, SameSite=Lax, Secure(운영), Path=/, 만료 일치.
- 상태 변경 요청의 Origin을 APP_ORIGIN과 비교하고 일치하지 않거나 브라우저 출처 검증 불가 시 거절하는 CSRF 방어 적용. 테스트에서 허용 Origin 헤더 사용. GET은 상태 변경 금지. CORS는 기본적으로 열지 않는다.
- API는 쿠키에서 인증된 사용자 ID만 신뢰. 요청 본문의 userId, authorId, score, isCorrect, attemptsUsed 등을 신뢰하지 않는다.
- 정답과 해설, 내부 is_correct, response_json은 공개/진행 API 및 프론트 빌드/정적 파일에 포함하지 않는다. 공식 시드 파일은 backend 전용. 작성자용 edit 및 종료 결과 응답만 예외.
- 잠긴 단서 본문은 공개 상세, 진행 API, 정적 파일, 프론트 상태 어디에도 미리 전송하지 않는다. 작성자 편집/미리보기와 종료 결과만 예외. 단서 해금 API에도 인증·CSRF·요청 제한을 적용한다.
- 스토리 콘텐츠에 HTML을 허용하지 않으며 React 텍스트 렌더링 사용, dangerouslySetInnerHTML 금지.
- 정렬 화이트리스트, SQL 바인딩, JSON 본문 크기 제한(예: 64KB), 서버 입력 검증, 로그인 및 제출 요청 rate limit 적용.
- 인증 오류와 권한 오류를 구분하고 DB 예외 세부 내용은 사용자에게 노출하지 않는다.
- 정답은 공개 저장소의 시드 코드나 다른 사용자 공유를 통해 알려질 수 있으므로 경쟁 무결성을 완전히 보장하지는 못한다. 수업 시연용이며 고위험 경쟁 서비스가 아니다.

## 9. UI/UX 디자인 실행 명세

### 9.1 디자인 토큰

```css
:root {
  --bg: #121419;
  --surface: #1E222B;
  --border: #353942;
  --primary: #C5A46D;
  --text: #EEEAE2;
  --muted: #B4B7BF;
  --success: #63B38B;
  --error: #D66B70;
  --radius: 10px;
}
```

- 수사 기록/사건 파일 느낌. 과도한 장식, 네온, 배경 영상, 패럴랙스 금지. 정적인 이미지와 텍스트 우선.
- Pretendard/Noto Sans KR 또는 시스템 한국어 폰트. 외부 폰트 실패 시 fallback. 본문 16px 전후, 줄간격 1.65~1.8, 제목 24~36px, 보조 정보 13~14px.
- 콘텐츠 최대 폭 1200px, 게임 본문 최대 900~1000px. 데스크톱 좌우 여백 24~32px, 모바일 16px. 카드 간격 16~24px.
- 스토리 카드: 1200px 이상 3~4열, 768~1199px 2열, 작은 화면 1열. 게임은 PC에서 사건/단서와 정답 영역 2단 가능, 모바일 세로 배치.
- 애니메이션: hover/focus 색상 전환 정도(120~180ms), prefers-reduced-motion 존중. 게임 성공/실패는 정적 아이콘과 텍스트.
- 버튼 최소 터치 영역 44px 권장, 키보드 조작 및 focus-visible, 폼 label 연결, 모달 포커스 이동/복구, 오류 aria-live. 성공/실패를 색상만으로 전달하지 않는다.
- 이미지 파일은 직접 만든 것 또는 사용 권한이 확인된 로컬 리소스. 출처 기록. 없어도 카테고리 아이콘+배경으로 카드가 완성되도록 구성. 사용자 이미지 업로드 제외.

### 9.2 페이지 및 화면 구성

| 경로 | 화면 및 핵심 구성 |
|---|---|
| / | 로고, 헤더, 슬로건, 시작 CTA, 게임 방법, 추천 공식 3~4개, 인기 사용자 3개 |
| /login | 아이디/비밀번호, 오류 표시, 회원가입 링크, 일반 로그인 후 공식 스토리로 이동, 보호 페이지에서 진입한 경우 원래 경로 복귀 |
| /register | 아이디/닉네임/비밀번호/확인, 입력 유효성 및 중복 안내 |
| /stories/official | 공식 스토리 카드, 검색/카테고리/난이도/정렬/페이지네이션 |
| /stories/community | 동일 목록 컴포넌트 + 제작 CTA, 작성자/좋아요/클리어율 |
| /stories/:id | 사건 기본 정보, 본문, 난이도, 작성자, 통계, 시작/이어하기/재도전 버튼 |
| /play/:sessionId | 사건 제목, 남은 기회, 본문, 잠긴/해금 단서 카드(스토리별 개수), 잔여 열람 기회, 6개 선택지, 확인 후 제출, 오답 피드백 |
| /result/:sessionId | 성공/실패, 사용 횟수, 공식 점수, 전체 단서/정답/해설, 다른 사건/재도전 |
| /create | 제작 폼(단서 제목·본문 가변 목록 및 열람 정책 설정), 임시 저장, 미리보기, 즉시 게시 |
| /stories/:id/edit | 기존 데이터 로딩, 수정/게시/비공개, 잠금 안내 |
| /ranking | 순위/닉네임/공식 첫 도전 점수/해결 건수, 내 순위 |
| /mypage | 현재 구현: 기본 '내 스토리' 탭에서 작성 목록·상태·플레이/좋아요 수·수정/숨김/재공개/삭제; 기록·점수 요약은 '플레이 기록' 탭(/mypage/history) |
| /mypage/profile | 현재 구현: '내 정보' 탭에서 계정 정보 조회·닉네임/비밀번호 변경 |
| /mypage/stories | 기존 링크 호환 경로: /mypage로 이동 |
| /mypage/history | 진행 중/성공/실패, 시도 횟수, 날짜, 이어하기/결과 |

존재하지 않는 경로는 404 화면. 보호 페이지에서 인증이 만료되면 로그인 화면으로 이동하고 복귀 경로를 보존한다(내부 경로만 허용).

2026-12-03 화면 이동 적용: 비로그인 상단바의 회원가입 버튼은 제거하고 로그인 화면의 회원가입 링크는 유지한다. 로그인 후 상단바는 공식 스토리·사용자 스토리·사용자 정보·로그아웃으로 구성하며 스토리 제작 버튼은 사용자 스토리 목록 안에 둔다. 사용자 정보에 새로 진입하면 내 스토리가 기본 탭이고, 내 정보 탭은 별도 경로로 연결한다. 기존 디자인 토큰과 계정·스토리 관리 기능을 재사용한다.

### 9.3 와이어프레임

```text
[THIRD GUESS]   공식 스토리 | 사용자 스토리 | 랭킹   [로그인/MY]
-----------------------------------------------------------------
  세 번의 기회, 하나의 진실.
  사건의 이면을 밝혀내세요.       [추리 시작] [게임 방법]
-----------------------------------------------------------------
  공식 사건 파일                                  [전체 보기]
  [CASE 001]         [CASE 002]         [CASE 003]
  제목/난이도         제목/난이도         제목/난이도
  상태/클리어율       상태/클리어율       상태/클리어율
-----------------------------------------------------------------
  인기 사용자 스토리                              [전체 보기]
  제목 | 작성자 | 좋아요 | 클리어율
```

```text
[공식 스토리] [사용자 스토리]                    [+ 제작하기]
[제목·작성자 검색] [카테고리] [난이도] [정렬]
총 N개
[스토리 카드] [스토리 카드] [스토리 카드]
[스토리 카드] [스토리 카드] [스토리 카드]
                        [이전] [1] [2] [다음]
```

```text
CASE 002 / NORMAL                      남은 기회: ● ● ○ 2회
마지막 방송                            [목록으로]
-----------------------------------------------------------------
사건 설명 및 정적 이미지                최종 질문
...                                    ( ) 선택지 1
단서 열람 기회 1/2                     ( ) 선택지 2
01 장비 점검 [열람 완료: 본문]          ( ) 선택지 3
02 수신 기록 [잠금 / 열어보기]           ( ) 선택지 4
03~06 나머지 제목 [잠금 / 열어보기]      ( ) 선택지 5
                                       ( ) 선택지 6
                                       [정답 제출]
                                       오답입니다. 남은 기회 2회.
```

### 9.4 사용자 흐름 및 인터랙션

- 방문 → 공개 스토리 탐색 → 로그인 → 시작/이어하기 → 단서 선택·해금 → 정답 선택 → 제출 확인 모달 → 결과 피드백 → 성공/실패 결과 화면 → 다음 사건.
- 제작 → 작성 폼 → 로컬 미리보기 → 임시 저장 또는 게시 → 커뮤니티 목록 반영 → 내 스토리에서 관리.
- 게임 화면: 제출 버튼은 미선택, 제출 중, 종료 상태에서 비활성화. 제출 확인에서 남은 횟수와 취소 불가 안내. 오답 선택지는 비활성화 및 오답 표시. 잘못된 요청은 횟수 차감 없이 오류 설명.
- 단서 카드: 잠김은 제목/잠금 아이콘/열어보기 버튼, 해금됨은 제목/본문/열람 완료 표시. 열기 전 기회 1개 소모 안내, 요청 중 버튼 비활성화. 한도 0이면 잠긴 카드만 비활성화. 오답 후 서버 additionalClueUnlocks 값으로 “추가 단서 N개를 열람할 수 있습니다” 표시(종료 시 제외). 모바일에서도 잔여 정답/단서 횟수를 쉽게 확인. 제작 폼에서 가변 단서 목록과 난이도 기본값/개별 열람 정책, 단계별 최대 열람 미리보기 제공. 단서 제목과 본문을 구분하고 제목에 정답이 드러나지 않도록 안내.
- 응답 유실 시 동일 requestId로 재시도하거나 세션 조회로 서버 상태 복구. 다른 탭에서 종료된 상태라면 서버 응답 기준으로 화면 갱신.
- 검색 입력 300ms debounce, AbortController 또는 동등한 방법으로 오래된 응답 무시. 필터/검색 변경 시 page=1, URLSearchParams로 조건 유지. 목록 로딩/빈 결과/오류/다시 시도 상태 구현.
- 폼은 입력 데이터 유지, 인라인 검증, 저장 성공/실패 메시지. 페이지 이탈 시 저장되지 않은 수정사항 확인. 삭제/비공개 확인 모달.
- 클리어율 데이터가 없으면 0% 대신 `—` 표시. 랭킹, 통계, 좋아요 수를 더미 데이터로 채우지 않는다.

## 10. 공식 스토리 콘텐츠 제작

8개 독자적인 스토리를 시드로 등록한다(쉬움 2, 보통 2, 어려움 2, 전문가 2 권장). 각 스토리는 사건·질문·제목과 본문을 가진 단서 3~12개 및 스토리별 열람 정책·6개 선택지·정답 1개·해설을 포함한다. 아래 제목은 신규 창작의 출발점이며 실제 내용은 에이전트가 완성한다. 정답과 해설에 의존하지 않아도 단서로 유일하게 정답을 고를 수 있도록 논리 검토한다. 지나치게 자극적인 묘사나 실제 사건/개인정보 사용은 피한다.

| 제목 | 난이도 | 소재 |
|---|---|---|
| 늦게 열린 가게 | EASY | 일상 속 의외의 이유 |
| 비어 있는 우편함 | EASY | 관찰과 시간 |
| 마지막 방송 | NORMAL | 문자와 사전에 합의한 신호 |
| 사라진 예약표 | NORMAL | 기록의 의미 |
| 멈춘 전광판 | HARD | 정보의 해석 |
| 두 개의 영수증 | HARD | 순서와 정황 |
| 아무도 누르지 않은 호출 | EXPERT | 가정의 오류 |
| 도착하지 않은 기록 | EXPERT | 모순되는 관측 |

예시: 마지막 방송. 매일 자정에 방송하는 남자가 방송 도중 청취자의 문자 메시지를 확인하고 경찰에 신고했다. 장비는 정상이고, 전화나 직접 목격은 없었다. 문자에는 노래 제목만 있었고, 제목이 평소 신청곡 목록에 없었다. 발신자와 남자는 과거 비상 상황에 대비한 연락 방식을 정한 적이 있다. 질문: 왜 신고했는가? 정답: 해당 제목은 사전에 합의한 구조 요청 암호였다. 나머지 5개 선택지는 단서와 충돌하거나 핵심 정황을 설명하지 못하는 설득력 있는 대안으로 구성한다. 예시 문제도 최종 시드 전 6개 단서로 구성하고 단서 제목이 정답을 노출하지 않도록 한다. 최대 허용 열람 수 안에서 선택 가능한 단서 조합 중 적어도 하나가 유일한 정답을 지지하도록 검토한다. 공식 시드에는 같은 난이도에서 서로 다른 정책을 가진 스토리도 포함한다.

시드 스크립트는 재실행 시 공식 콘텐츠를 중복 생성하지 않고 기존 플레이 데이터를 초기화하지 않는다. 테스트 데이터/사용자 계정은 별도 테스트 DB 또는 명시적 시연용 스크립트로 생성한다.

## 11. 자동화 테스트 및 검증

Vitest + Supertest로 실제 Express 앱과 임시 SQLite DB를 연결하여 테스트한다. 테스트별 독립 DB 또는 초기화된 fixture를 사용하며 운영 DB는 변경하지 않는다. 정상/예외 요청 후 HTTP 응답뿐 아니라 DB 상태도 확인한다. 다음 목록은 자체 권장 기준이며 교수자가 정한 고정 개수가 아니다.

| ID | 시나리오 | 기대 결과 |
|---|---|---|
| T01 | 정상 회원가입 | 201, 비밀번호 해시 저장 |
| T02 | 아이디/닉네임 중복 | 409, 중복 행 없음 |
| T03 | 정상 로그인 | 200, HttpOnly 쿠키, 내 정보 조회 성공 |
| T04 | 잘못된 비밀번호 | 401, 인증 쿠키 발급 없음 |
| T05 | 비회원 게임 시작 | 401, 세션 미생성 |
| T06 | 공개 스토리 시작 | 201, IN_PROGRESS, 0회 사용 |
| T07 | 진행 중 중복 시작 | 200, 동일 세션 |
| T08 | 첫 번째 정답 | CLEARED, 정확한 공식 점수 |
| T09 | 첫 번째 오답 | IN_PROGRESS, 남은 기회 2 |
| T10 | 세 번째 정답 | CLEARED, 3회 점수 |
| T11 | 세 번째 오답 | FAILED, 첫 공식 도전 0점 기록 |
| T12 | 네 번째 제출 및 성공 후 제출 | 409, DB 불변 |
| T13 | 같은 선택지 다른 requestId로 제출 | 409, 횟수 유지 |
| T14 | 타인 세션 조회/정답 제출 | 403, DB 불변 |
| T15 | 다른 스토리 선택지 제출 | 400, 횟수 유지 |
| T16 | 같은 requestId 재요청 | 최초 응답 재현, 단 한 번만 반영 |
| T17 | 종료 전 결과 조회 및 정답 노출 검사 | 409, 목록/상세/진행 응답에 정답·해설 없음 |
| T18 | 첫 성공 후 재도전 | 새 세션, 추가 점수 없음 |
| T19 | 첫 실패 후 재도전 성공 | 추가 점수 없음, 기존 0점 유지 |
| T20 | 정상 스토리 작성 및 즉시 게시 | 201/200, 커뮤니티에 노출 |
| T21 | 필수값 누락 게시 | 400, DRAFT 유지 |
| T22 | 6개 미만 선택지, 잘못된 정답 인덱스, 중복 선택지 | 400, 공개 금지 |
| T23 | 타인의 스토리 수정/삭제 | 403, DB 불변 |
| T24 | 플레이 이력 존재 후 문제 내용 수정 | 409 STORY_LOCKED |
| T25 | 비공개/삭제 이후 새 도전 | 거절, 기존 세션 진행/조회 가능 |
| T26 | 좋아요 반복 등록/취소 | 멱등성, 중복 없음 |
| T27 | 트랜잭션 중간 강제 DB 오류 | 제출/횟수/상태/점수 전체 롤백 |
| T28 | 동시 시작 및 동시 정답 제출 | 진행 세션 1개, 제출 최대 3회, 중복 점수 없음 |
| T29 | 사용자 스토리 클리어 | 공식 점수 없음 |
| T30 | 재접속/서버 재시작 | DB에서 진행 상태 복구 |
| T31 | 토큰 변조/만료, 허용되지 않은 Origin | 인증 또는 CSRF 거절 |
| T32 | OFFICIAL 수정 요청 및 authorId 위조 | 거절, 기존 데이터 유지 |
| T33 | 스토리 등록 중 단서/선택지 저장 실패 | 전체 롤백 |
| T34 | 같은 requestId와 다른 choiceId | 409, 횟수 유지 |
| T35 | 정렬/검색 악성 입력 | 허용된 쿼리만 실행, DB 유지 |
| T36 | 본인 커뮤니티 스토리 실제 도전 | 거절, 미리보기만 가능 |
| T37 | 랭킹 동점/초기 클리어율 | 일관된 순서, 종료 기록 없으면 null |

| T38 | 최초 게임 세션 조회 | NORMAL 예시 제목 6개, 본문 없음, 열람 기회 2 |
| T39 | 플레이어가 임의 순서로 2개 해금 | 선택한 단서만 본문 공개, 기회 0 |
| T40 | 한도 초과 또는 타인/다른 스토리 단서 해금 | 거절, DB 불변 |
| T41 | 이미 열린 단서 재요청 | 200, 해금 행 중복 없음 |
| T42 | 첫째·둘째 오답 후 한도 증가 | NORMAL 예시 4/6, 미사용 기회 이월 및 개별 정책 적용 |
| T43 | 잘못된/중복 정답 요청 | 단서 한도 유지 |
| T44 | 동시에 남은 기회보다 많은 해금 요청 | 한도 이내만 성공 |
| T45 | 새로고침·서버 재시작·재도전 | 기존 기록 복원, 재도전은 0개 해금/스토리별 초기 기회 |
| T46 | 종료 후 해금 요청 및 결과 조회 | 해금 거절, 결과에서 전체 본문 공개 |
| T47 | 공개/진행 API 및 프론트 빌드 검사 | 잠긴 단서 본문 미노출 |
| T48 | 단서 3~12개 범위 위반 또는 제목 누락 게시 | 400, 공개 금지 |
| T49 | 해금 저장 실패 또는 종료와 해금 동시 요청 | 롤백, 종료 후 새 해금 없음 |

| T50 | 같은 난이도 두 스토리에 다른 I/A/B 설정 | 각각 저장 정책 적용, 난이도 하드코딩 없음 |
| T51 | HARD 기본값 8개, 2/2/1 | 한도 2→4→5, 남은 3개는 종료 전 잠김 |
| T52 | 정책 음수/소수/누락된 부분 필드/총합 초과/최초 전체 공개 | 400, 공개 금지 |
| T53 | 난이도 기본값 적용 및 개별 수정 후 재조회 | 저장된 개별 정책 유지 |
| T54 | 세션 생성 후 정책 수정 시도 | 409 STORY_LOCKED, 기존 정책 유지 |
| T55 | 첫 오답 보너스와 둘째 보너스가 다른 스토리, 미사용 기회 이월 | 정확한 한도·잔여·증가분 응답, 중복 지급 없음 |

실패 테스트는 DB 트리거 또는 주입 가능한 저장 계층의 예외 등을 사용해 실제 트랜잭션 롤백을 확인한다. 테스트 실행 명령, 준비 상태, 수행 동작, 예상 결과, 실제 결과, PASS/FAIL/미실행, 증거를 docs/TEST.md에 남긴다. 예상 결과를 실제 결과로 복사하지 않는다.

### 11.1 수동 브라우저 검증

- [ ] 회원가입 → 로그인 → 공식 스토리 → 오답 → 새로고침 → 이어하기 → 정답 → 결과 → 랭킹 반영
- [ ] 스토리별 초기 한도까지 자유 선택 → 한도 초과 차단 → 오답 후 설정된 추가 개수 확인 → 새로고침 복원 → 종료 후 모든 단서 공개
- [ ] 3회 오답으로 실패하고 네 번째 요청이 차단되는지 확인
- [ ] 사용자 A가 스토리 작성 및 즉시 게시 → 사용자 B가 목록 검색 및 플레이
- [ ] 사용자 B가 A의 편집 API 요청 시 거절되는지 확인
- [ ] 플레이 이력이 생긴 뒤 A가 문제 내용을 수정하면 거절되는지 확인
- [ ] 비공개 처리 뒤 신규 도전은 막히고 기존 이력이 유지되는지 확인
- [ ] 모바일 화면 및 키보드 조작, 확인 모달, 오류/빈 목록 상태 확인
- [ ] 브라우저 Network와 빌드 파일에 미종료 공식 스토리 정답이 없는지 확인
- [ ] 서버 재시작 후 데이터가 유지되는지 확인
- [ ] JCloud 외부 브라우저로 로그인부터 핵심 흐름까지 확인(배포 접근 권한 필요)

## 12. 개발 단계 및 작업 완료 기준

| 단계 | 작업 | 완료 조건 |
|---|---|---|
| 1 | 저장소/환경/DB 초기화 | npm 설치, DB 초기화, 서버 헬스체크 정상 |
| 2 | 인증 및 권한 | 가입/로그인/로그아웃/내 정보, 인증 테스트 통과 |
| 3 | 공식 시드 및 스토리 조회 | 8개 스토리 목록/상세, 실제 DB 검색·정렬·페이징 |
| 4 | 게임 엔진 | 시작/이어하기/단서 선택 해금/오답 후 한도 증가/3회 제한/결과/재도전/롤백 테스트 통과 |
| 5 | 기본 프론트엔드 | 로그인부터 실제 게임 결과까지 화면으로 동작 |
| 6 | 사용자 콘텐츠 | 작성/미리보기/즉시 게시/수정/삭제/비공개 및 권한 테스트 |
| 7 | 완성도 기능 | 점수·랭킹·좋아요·마이페이지·반응형 디자인 연결 |
| 8 | 통합 검증 | npm test, npm run build, 수동 시연 및 오류 수정 |
| 9 | 배포 | JCloud 설정 및 외부 검증(권한이 있을 경우) |
| 10 | 문서화 | README/ERD/API/테스트/배포/AI 활용 기록 완성 |

MVP를 먼저 구현하되 완성도 기능도 가능한 범위에서 완료한다. 시간 부족 시 미완료 목록을 명확히 남긴다. 자동 테스트와 빌드가 실제로 성공하고 주요 화면이 API에 연결되기 전에는 완료로 표시하지 않는다.

**2026-12-03 구현 현황:** 1~6단계의 개발 환경, 인증, 공식 스토리 8개, 게임·선택형 단서, 사용자 스토리 CRUD·즉시 게시와 관련 API가 구현됐다. 2026-12-02 Windows Smart App Control이 서명되지 않은 `better_sqlite3.node`를 차단하여 SQLite 연결을 Node.js 24.22.3의 `node:sqlite` 호환 어댑터로 교체했다. 기존 9개 테이블 스키마와 사용자·스토리·게임 기록은 보존했고 bcrypt 인증은 유지했다. UI 이동 개선 후 2026-12-03 Node.js 24.22.3/npm 11.19.1에서 `npm test` 45/45 및 `npm run build`가 통과했다. 사용자가 보고한 직접 UI 검증은 23개 중 20개 완료이며, 로그인 후 상단바의 제작 버튼 제거·UI 개선 이후 자동화 테스트 전체 통과·PC/모바일 반응형 UI의 3개는 **사용자 직접 검증 미실시**로 남긴다. 자동화 테스트 항목은 별도 실행으로 통과했으며 직접 검증 수에 더하지 않는다. 다음 구현 범위는 7단계의 점수·랭킹·좋아요·기록 및 남은 화면 작업으로, JCloud 배포는 아직 완료되지 않았다. 상세 검증은 `docs/TEST.md`를 따른다.

**2026-12-20 구현 현황:** 7단계의 공식 첫 도전 점수(4.1, 정답 제출 트랜잭션 내 기록), 랭킹(`/api/rankings`, `/ranking`), 좋아요(`PUT/DELETE /api/stories/:id/like`), 개인 기록·통계(`/api/users/me/history`, `/api/users/me/stats`, `/mypage/history`)를 구현했다. 스키마 변경은 없다. 점수 기능 이전에 끝난 공식 첫 도전은 `npm run db:backfill-scores`로 보완할 수 있다. HTTP 전용 배포를 위한 `USE_HTTPS` 설정과 `deploy/jcloud-setup.sh`를 추가했다. `npm test` 60/60, 빌드, 임시 DB HTTP 흐름 19/19를 확인했다. 7단계 화면의 브라우저 직접 확인, 8단계 수동 시연, 9단계 JCloud 배포는 아직 수행하지 않았다.

### 12.1 일정 참고

- 12/1~2: 요구분석/설계, 12/2~3: 환경/DB, 12/3~6: 인증/스토리, 12/5~8: 게임 로직, 12/6~11: 화면, 12/9~12: 사용자 제작, 12/11~13: 랭킹/좋아요/전적, 12/13~15: 통합 테스트, 12/15~16: 배포, 12/16~18: 보고서/영상/제출.
- 일정은 제안이며 사용자 또는 팀의 상황에 따라 조정한다.

### 12.2 Git 및 협업

main(배포), develop(통합), feature/auth, feature/story, feature/game, feature/community, feature/ranking, feature/ui, feature/test. 개인 프로젝트는 간단히 main + 기능 브랜치로 운영 가능. 커밋은 feat/fix/style/test/docs/refactor 접두사 사용. 팀이라면 PR로 통합 및 리뷰하고 각 팀원이 실제 담당 기능과 관련 테스트를 설명할 수 있도록 한다. 에이전트는 원격 push, 기존 브랜치 삭제, 강제 push를 임의 수행하지 않는다.

## 13. JCloud 배포

JCloud 인스턴스 OS/SSH/공인 IP/방화벽/도메인/HTTPS 가능 여부는 실제 수업 제공 정보로 확인한다. 확인되지 않은 주소, 계정, 배포 성공 여부를 만들지 않는다.

1. 지원 Node LTS, Git, Nginx, PM2 등 준비. 서버와 로컬 Node 버전 호환 확인.
2. 최종 Git 저장소 clone/pull, npm ci 실행. 실제 디렉터리 구조에 맞게 실행 명령 기록.
3. 운영 `.env` 설정(충분히 무작위인 JWT_SECRET, 영속 DB 절대 경로, 실제 APP_ORIGIN, TRUST_PROXY 실제 구성에 맞춤).
4. DB 스키마 및 시드 적용. 재배포 시 기존 DB 보존 및 백업. 테스트 계정은 별도 스크립트나 환경변수로 생성.
5. `npm run build`로 React 빌드. Express가 빌드 디렉터리를 정적 제공하고 API 이외의 React Router 경로에 index.html을 제공. API 404를 HTML로 반환하지 않도록 처리.
6. PM2로 서버 실행 및 재시작 설정. Nginx가 외부 HTTPS 요청을 내부 Express로 전달. 역방향 프록시 환경에서 secure cookie 및 proxy 설정 확인.
7. 필요한 포트만 개방. DB 파일, 소스, `.env`, 백엔드 시드 디렉터리는 웹 정적 경로로 노출하지 않는다.
8. 다른 컴퓨터에서 실제 주소로 접속, 로그인/공식 게임/사용자 게시/데이터 지속 확인.
9. 서버 실행 상태를 채점 기간에 유지. 주소, 테스트 계정, 시연 순서는 LMS 제출란에만 기록한다.

접속 권한이나 HTTPS 환경이 준비되지 않았으면 docs/DEPLOY.md에 부족한 정보와 실행 가능한 명령, 확인할 체크리스트를 남긴다. 실제 배포 여부와 로컬 검증을 구분한다.

## 14. 과제 요구사항 대응 및 제출물

근거: `Term_Project_안내문.pdf` 2~8페이지. 과제는 기능 수보다 핵심 흐름과 규칙, 테스트 근거, 배포 및 이해도를 평가한다.

| 필수 요구 | 대응 |
|---|---|
| 화면·서버·DB CRUD | 사용자 스토리 생성/조회/수정/삭제(이력 보존 시 비활성화) |
| 회원가입·로그인 | bcrypt, JWT 인증 |
| 접근 권한 | 스토리 작성자/게임 세션 소유자 검사 |
| 상태 변화 | 게임 진행→성공/실패, 스토리 임시→게시→비공개/삭제 |
| 예외/일관성 | 3회 제한, 중복 제출, 점수 중복, 트랜잭션 |
| 자동화 테스트 | Vitest/Supertest 정상·예외·롤백 검증 |
| 외부 배포 | JCloud에서 실제 서비스 제공 |

평가: 문제 정의 및 설계 20, 핵심 구현 30, 예외 처리 및 테스트 20, 배포 및 문서화 10, 시연 및 코드 이해 20점.

제출물: GitHub 전체 코드 및 README, JCloud 주소/테스트 계정/기능 확인 순서, 보고서 PDF(`docs/report.pdf`에도 저장), 1~3분 시연 영상, LMS에 이름/학번/팀원/저장소 URL/최종 커밋 SHA/배포 정보/영상 링크. 실제 증거와 접근 권한 확인. 보고서는 자유 형식이며 기존 JWT 보고서 양식은 참고만 한다.

### 14.1 README 필수 내용

서비스 소개, 구현 범위, 사용 기술 및 실제 버전, 아키텍처, 설치/실행 명령, 환경변수 설명, DB 초기화 및 시드, 테스트 실행, 실제 배포 정보 또는 미배포 상태, 알려진 제한사항, 담당 기능, 참고 자료 및 라이선스.

### 14.2 보고서 및 시연 계획

보고서: 서비스 소개와 범위, ERD 및 상태전이도, API, 주요 설계 결정, 구현 및 트랜잭션, 테스트 실제 결과, 배포 증거, 개인 기여와 AI 활용, 미구현 사항. AI 활용은 제안받은 내용/반영 파일/직접 수정/검증 결과를 기록한다. 보고서 PDF 및 영상은 실제 구현 및 검증 결과가 확보된 뒤 작성하며 가짜 캡처나 결과를 만들지 않는다.

3분 영상 예시: 0:00~0:15 서비스 소개, 0:15~0:35 인증, 0:35~1:15 게임, 1:15~1:45 사용자 스토리 즉시 게시, 1:45~2:10 권한 및 3회 초과 예외, 2:10~2:40 핵심 코드/DB, 2:40~3:00 테스트/배포.

## 15. 에이전트 최종 인계 체크리스트

- [ ] 실제 구현 소스와 의존성 잠금 파일
- [ ] DB schema 및 중복 없이 실행되는 seed
- [ ] 공식 스토리 8개 및 유효성 검증
- [ ] 인증, 스토리 CRUD, 선택형 단서 해금, 3회 게임 흐름, 서버 권한 검사
- [ ] 공식 점수와 사용자 콘텐츠 분리
- [ ] 중복 요청, 상태 위반, 트랜잭션 및 정답 노출 방지
- [ ] 실제 API를 사용하는 UI, 반응형 및 오류 상태
- [ ] npm test 실행 결과와 실패/미실행 항목 기록
- [ ] npm run build 실행 결과
- [ ] 새 디렉터리에서 README대로 실행할 수 있는지 검증
- [ ] JCloud 배포 여부 및 접근 제약 기록
- [ ] README, docs/ERD.md, docs/API.md, docs/TEST.md, docs/DEPLOY.md, docs/AI_USAGE.md

작업 종료 시 변경 파일, 구현 완료 기능, 실제 실행 명령, 테스트 통과/실패 수, 빌드 결과, 로컬 접속 주소, 배포 상태, 남은 작업 및 중요한 설계 변경을 간단히 보고한다. 실제 실행하지 않은 명령은 실행했다고 주장하지 않는다.
