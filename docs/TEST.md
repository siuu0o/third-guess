# 1단계 개발 환경 검증

검증 환경: Windows 11 / PowerShell / NVM 2.0.0 / Node.js **24.22.3** / npm **11.19.1**. 2026-12-01 로컬 실행 결과. 이전 Node.js 22.23.2 결과와 구분한다.

PowerShell 명령에서 `$node24`는 `C:\Users\kimsi\AppData\Local\Author Software\nvm\installs\v24.22.3`이며, 먼저 `$env:Path = "$node24;$env:Path"`를 실행했다. 아래 `npm.cmd`는 `& "$node24\npm.cmd"`를 뜻한다. 이 경로의 `node.exe --version`은 `v24.22.3`, `npm.cmd --version`은 `11.19.1`이었다.

| 항목 | 실제 실행 명령/요청 | 실제 결과 | 상태 |
|---|---|---|---|
| 1. React + Vite 개발 실행 | `npm.cmd run dev`, `GET http://127.0.0.1:5173/`, `/src/main.jsx` | Vite 6.4.6 준비, HTML 200, JS 200 | PASS |
| 2. Express 개발 실행 | `npm.cmd run dev` | Express 포트 3000 리슨 | PASS |
| 3. 프론트와 API 통신 | `GET http://127.0.0.1:5173/api/health` | 200 JSON `{status:"ok",database:"ok"}` | PASS |
| 4. Vite 프록시 | 동일 요청 및 `GET http://127.0.0.1:3000/api/health` | 양쪽 200, 동일 JSON | PASS |
| 5. SQLite 연결 | Node 24에서 `better-sqlite3`로 파일 DB 조회 | SQLite 3.49.2, `foreign_keys=1`, `journal_mode=wal`, `busy_timeout=5000` | PASS |
| 6. DB 초기화 | `npm.cmd run db:init`, `sqlite_master` 조회 | 종료 코드 0, 지정된 9개 테이블 확인 | PASS |
| 7. 환경변수 | 임시 `backend/.env`에 PORT=3100, DATABASE_PATH 지정 후 설정 모듈 로드 | PORT=3100 및 백엔드 기준 절대 DB 경로 확인; 임시 파일 제거 | PASS |
| 8. `.gitignore` | `git check-ignore backend/.env backend/database/game.db frontend/dist/index.html` | 모두 무시됨; `.env.example`은 무시되지 않음 | PASS |
| 9. 패키지 구성·설치 | `npm.cmd ci --no-audit --no-fund`, `npm.cmd ls --depth=0` | 종료 코드 0, 351개 설치, 2개 workspace 의존성 확인 | PASS |
| 10. 프로덕션 빌드 | `npm.cmd run build` | Vite 6.4.6, 1592개 모듈 변환, dist 생성 | PASS |
| 11. 자동화 테스트 | `npm.cmd test` | 1개 파일, 2개 테스트 통과 | PASS |
| 12. README 명령 | 문서의 설치·초기화·개발·빌드·테스트·프로덕션 실행 명령 검증 | 직접 경로 호출 방식으로 모두 실행 가능 | PASS |
| 네이티브 모듈 | Node 24에서 `better-sqlite3` 메모리 쿼리 및 `bcrypt.hash/compare` | 쿼리 성공, bcrypt 비교 `true`; Node ABI 137 | PASS |
| 프로덕션 실행 | `NODE_ENV=production`으로 `npm.cmd start`, `GET :3000/`, `/api/health`; 기본 환경에서 `/api/unknown` | 순서대로 200 HTML, 200 JSON, 404 JSON | PASS |

요청된 패키지의 설치 버전: React 19.3.1, Vite 6.4.6, Express 4.22.3, better-sqlite3 11.10.0, bcrypt 5.1.1, jsonwebtoken 9.0.3, Vitest 2.1.9, Supertest 7.3.2. React/Vite는 개발·빌드로, Express/Supertest/Vitest는 실제 API 테스트로, SQLite/bcrypt는 Node 24에서 직접 호출해 확인했다. `jsonwebtoken`은 HS256 서명·검증을 직접 확인했다. 인증 기능은 아직 구현 전이다. 의존성 버전과 package-lock.json은 변경하지 않았다.

## 남은 환경 문제

- NVM shim의 `npm --version`은 `NVM4306`을 반환한다. NVM이 `node_modules/npm/bin/npm-cli.js`를 신뢰하지 않는다고 보고했다. `npm.cmd` 단독 호출은 PATH에 없어 `CommandNotFoundException`이 발생한다. 설치 경로를 명시한 `npm.cmd`는 정상 실행된다.
- NVM은 레지스트리 접근 거부 및 기본 버전 미설정을 보고했다. NVM의 신뢰 기록을 재등록하거나 재설치하지 않았으며, 설정/무결성 검증도 비활성화하지 않았다. 원치 않는 파일 변경 여부를 확인한 뒤 사용자 권한에서 신뢰 가능한 재설치 또는 NVM 안내의 `nvm reshim`을 진행해야 한다.
- `npm ci`는 일부 패키지 install script의 `allowScripts` 적용 범위 경고를 출력했다. 이 환경에서 네이티브 모듈과 빌드는 실제로 성공했다.
- 공식 스토리, 게임, 단서 해금은 1단계 범위 밖이었다. 인증 구현 검증은 아래 2단계 기록을 참조한다.

## 2단계 회원 인증 검증

환경: Windows 11, Node.js 24.22.3, npm 11.19.1. README의 Node 24 직접 경로로 실행했다. 테스트 DB는 매 테스트마다 독립 메모리 SQLite를 사용했다.

| 명령/시나리오 | 실제 결과 | 상태 |
|---|---|---|
| `npm test` | 인증 9개, 기존 헬스 2개 테스트 통과 | PASS |
| 정상 가입·로그인·`/me` | 201/200/200, HttpOnly·SameSite=Lax 쿠키, JWT 서명 검증 | PASS |
| 중복 아이디·닉네임 | 각각 409, 사용자 행 1개 유지 | PASS |
| 잘못된 입력·비밀번호 | 400/401, 사용자 행 미생성 | PASS |
| 비밀번호 저장 | 평문 미포함, bcrypt 검증 성공 | PASS |
| 비인증·만료·변조 토큰 | 각각 401 및 구분된 오류 코드 | PASS |
| 닉네임·비밀번호 변경 | 닉네임 갱신, 중복 409, 기존 암호 로그인 실패, 새 암호 성공 | PASS |
| 로그아웃 | 204, 쿠키 만료 헤더 | PASS |
| CSRF Origin | 누락·다른 출처 403, DB 불변 | PASS |
| 로그인 요청 제한 | 21번째 요청 429 | PASS |
| 운영 키·쿠키 | 기본 키로 운영 시작 거절, 운영 쿠키 Secure | PASS |
| 실제 Vite 프록시 API | 가입 201, 로그인 200, `/me` 200, 로그아웃 204, `/login` HTML 200 | PASS |
| `npm run build` | Vite 6.4.6 빌드 성공 | PASS |

실제 프록시 검증은 `DATABASE_PATH=./database/auth-smoke.db`로 분리해 실행했으며 검증 후 해당 DB를 제거했다. 실서비스 DB 데이터는 변경하지 않았다. 프로덕션 빌드 결과는 생성됐으나 외부 배포는 수행하지 않았다.

최종 회귀 실행에서 테스트 11/11 통과, 프론트엔드 빌드 성공을 확인했다. 로그인 입력에 bcrypt의 72바이트 제한 검증을 추가한 직후 요청 제한 테스트가 기존 4자 비밀번호를 사용해 한 번 실패했다. 테스트 입력을 유효한 길이로 수정한 뒤 재실행하여 11/11 통과했다.

## 3단계 공식 스토리 검증

환경: Windows 11, Node.js 24.22.3, npm 11.19.1. README의 Node 24 직접 경로 사용.

| 명령/시나리오 | 실제 결과 | 상태 |
|---|---|---|
| `npm run db:seed` 첫 실행 | 공식 스토리 8건 삽입 | PASS |
| `npm run db:seed` 두 번째 실행 | 삽입 0건, 공식 스토리 총 8건 유지 | PASS |
| 실제 파일 DB 조회 | 공식 8건, 단서 60건, 선택지 48건; 기존 사용자 1건 유지 | PASS |
| 시드 난이도·선택지·단서 정책 | EASY/NORMAL/HARD/EXPERT 각 2건, 각 선택지 6개·정답 1개, 정책 제약 통과 | PASS |
| 시드 중간 오류 롤백 | 테스트 DB 트리거로 삽입 실패 유도, 스토리·단서 0건 유지 | PASS |
| 공개 목록·상세 | 200, 상세 단서 제목만 포함 | PASS |
| 검색·필터·정렬·페이지 | 난이도/카테고리/제목 및 3개씩 2페이지 검증 | PASS |
| 오류·권한 | 잘못된 조건 400, 없는/비공개 스토리 404, 유효 쿠키 개인 상태 반영, 무효 쿠키 401 | PASS |
| 정답/본문 노출 검사 | 목록·상세 JSON에서 8개 해설·정답 선택지·단서 본문 미검출 | PASS |
| Vite 프록시 실제 요청 | HARD 목록 2건 200, 상세 200·제목 8개·본문 없음, `/stories/official` HTML 200 | PASS |
| 프론트 빌드 파일 검사 | 시드의 고유 해설 문구 미검출 | PASS |
| `npm test` | 3개 파일, 총 19개 테스트 통과(기존 인증 9개·헬스 2개 포함) | PASS |
| `npm run build` | Vite 6.4.6, 1603개 모듈 변환 성공 | PASS |

브라우저에서 실제로 카드를 클릭하고 필터를 조작하는 수동 검증은 수행하지 않았다. 게임 시작·정답 판정·단서 해금은 아직 미구현이다. 외부 배포도 수행하지 않았다.

## 4~5단계 게임·단서 해금 검증

환경: Windows 11, Node.js 24.22.3, npm 11.19.1. README의 Node 24 직접 경로를 사용했다. 기존 19개 테스트와 새 게임 테스트를 함께 실행했다.

| 명령/시나리오 | 실제 결과 | 상태 |
|---|---|---|
| `npm test` | 게임 12개 및 기존 19개, 총 31개 테스트 통과 | PASS |
| 비회원·타인 접근 | 비회원 시작 401, 타인 세션·해금·제출 403 | PASS |
| 시작·중복 시작·재도전 | 생성 201, 진행 세션 반환 200, 종료 뒤 일반 시작 409, 재도전 새 세션 201 | PASS |
| 선택형 해금 | 임의 순서 해금, 중복 무료, 초기 한도 초과 409, 다른 스토리 단서 400 | PASS |
| 스토리별 정책·이월 | NORMAL 2→4→6, 다른 HARD 정책 2→3, 미사용 기회 이월 | PASS |
| 답 제출 | 같은 선택지 409, 다른 스토리 선택지 400, 같은 requestId 멱등, 다른 선택지로 재사용 409 | PASS |
| 성공·실패 | 첫·둘째·셋째 정답 성공 및 세 번째 오답 실패, 종료 후 해금·제출 409 | PASS |
| 결과·비밀 노출 | 진행 중 결과 409; 잠긴 단서 본문·정답·해설 미노출; 종료 후 전체 단서·정답·제출 기록 공개 | PASS |
| 동시 요청 | 초기 한도 2개에 3개 동시 해금 → 2개 성공; 4개 동시 답 제출 → 3개만 반영 | PASS |
| 저장 실패 롤백 | 제출 기록·단서 해금 강제 실패 후 횟수·상태·기회 불변 | PASS |
| 비공개 전환 | 기존 진행 세션 복원·완료 가능, 새 시작과 재도전 차단 | PASS |
| `npm run build` | Vite 6.4.6 프로덕션 빌드 성공 | PASS |

실제 HTTP 확인은 별도 `backend/database/game-smoke.db`에 공식 스토리를 시드하고 Vite 프록시 `http://localhost:5173/api`를 통해 수행했다. 사용자 A는 한 단서 해금·첫 오답 뒤 서버를 재시작했고, 세션 조회에서 시도 1회·해금 1개가 복원됐다. 이어 두 번째 제출에서 `CLEARED`, 결과 200·전체 단서 6개·제출 기록 2개를 확인했다. 사용자 B는 세 번 오답으로 `FAILED`, 결과 200·전체 단서 6개·제출 기록 3개를 확인했다. 검증 후 임시 DB는 제거했다. 기존 사용자 DB와 공식 시드 파일은 변경하지 않았다.

점수·랭킹은 이번 범위 밖이다. `scoreEarned:null`은 0점이 아니라 아직 계산하지 않았다는 뜻이며, `score_records`는 생성하지 않는다. 브라우저에서 마우스·키보드로 화면을 직접 조작하는 수동 검증은 수행하지 않았다.
