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

## 6단계 사용자 스토리 검증

환경: Windows 11, `C:\Users\kimsi\AppData\Local\Author Software\nvm\installs\v24.22.3`의 Node.js 24.22.3과 npm 11.19.1. NVM 설정은 변경하지 않았다. DB 스키마·공식 시드·의존성 버전 변경 없음. 별도 인메모리 SQLite에서 HTTP(Supertest) 요청으로 검증해 기존 사용자 DB를 건드리지 않았다.

```powershell
$node24 = 'C:\Users\kimsi\AppData\Local\Author Software\nvm\installs\v24.22.3'
$env:Path = "$node24;$env:Path"
& "$node24\npm.cmd" test
& "$node24\npm.cmd" run build
```

| 명령/시나리오 | 실제 결과 | 상태 |
|---|---|---|
| `npm test` | 기존 31개와 커뮤니티 테스트 9개, 총 40개 통과 | PASS |
| 별도 DB 프로덕션 실행 | `NODE_ENV=production`, 포트 31876에서 `/api/health` → `status:ok,database:ok`, `/stories/community` → HTML 200 | PASS |
| `npm run build` | Vite 6.4.6 프로덕션 빌드 성공 | PASS |
| 인증·CSRF | 비로그인 생성 401, Origin 누락 403, 서버 관리 필드 위조 400 | PASS |
| 작성·게시 | 제목만 있는 임시저장 201, 불완전 게시 400, 완전한 스토리 게시 200 | PASS |
| 입력 검증 | 잘못된 카테고리·난이도·중복 단서·중복/부족 선택지·정답 인덱스·정책·본문 길이 거절 | PASS |
| 권한 | 타인 편집·수정·삭제 403, 공식 스토리 회원 수정·삭제 403 | PASS |
| 공개 범위 | DRAFT/PRIVATE 상세 404, PUBLISHED 공개 목록·상세 200, 일반 응답에 해설·단서 본문 없음 | PASS |
| 변경·상태 | 미플레이 스토리 수정 200, 비공개 후 재게시 200, 플레이 후 내용 변경 409 `STORY_LOCKED` | PASS |
| 삭제 | 미사용 DRAFT 물리 삭제, 플레이한 스토리 소프트 삭제 및 게임 기록 보존 | PASS |
| 트랜잭션 롤백 | 선택지 삽입 강제 오류로 PUT 500, 제목·단서·선택지 이전 값 유지 | PASS |
| 사용자 A → B HTTP 전체 흐름 | A 작성·게시, B 시작·단서 열람·정답 제출·결과 조회; 공식 점수 기록 0건 | PASS |

테스트의 강제 DB 오류는 롤백을 확인하기 위한 것이며 해당 케이스에서는 서버 오류 로그가 의도적으로 출력된다. 실제 브라우저에서 제작 폼을 마우스·키보드로 조작하는 수동 검증과 외부 배포는 수행하지 않았다.

## 2026-12-02 Windows Smart App Control 네이티브 모듈 차단 재진단

현재 브랜치 `feature/story-editor`, Node.js 24.22.3, npm 11.19.1. 기존 SQLite 파일·시드·사용자·게임 기록은 변경하거나 삭제하지 않았다. 이 절의 실패 결과는 위의 2026-12-01 통과 결과를 현재 PC에서 재검증한 결과이며, 과거 통과를 현재 통과로 간주하지 않는다.

| 항목 | 실제 관찰 | 결과 |
|---|---|---|
| 네이티브 로드 | `node -e "require('better-sqlite3')(':memory:')"`에서 `ERR_DLOPEN_FAILED`, Application Control 차단 | FAIL |
| CodeIntegrity | Operational 이벤트 3077/3033이 `better_sqlite3.node`와 정책 ID `{0283ac0f-fff1-49ae-ada1-8a933130cad6}` 기록 | 원인 확인 |
| 서명 | `Get-AuthenticodeSignature`는 `NotSigned`; 연관된 이벤트 3089의 `TotalSignatureCount=0` | 원인 확인 |
| 파일/패키지 | SHA-256 `2DD1D274AD5FDB100698EF6755A3670B8728F448F9486471EE4DEE5F30146533`; 설치 버전 `better-sqlite3@11.10.0`, x64 PE, npm lock의 원본은 npm registry | 확인 |
| ABI | Node의 `process.versions.modules=137`, 바이너리에서 `node_register_module_v137` 식별 | ABI 일치; 현재 로드는 정책에 차단 |
| 실제 백엔드 | 별도 임시 DB 경로로 `node backend/src/server.js` 실행 시 로드 차단으로 종료 코드 1 | FAIL |
| Health Check | `/api/health`에 연결할 서버가 없어 요청 실패 | FAIL |
| `npm test` | 5개 테스트 파일, 40개 모두 동일한 네이티브 로드 차단으로 실패 | FAIL |
| `npm run build` | Vite 6.4.6, 1608개 모듈 변환, 빌드 성공 | PASS |

정책 ID는 Microsoft의 `VerifiedAndReputableDesktop` Smart App Control 정책과 일치한다. 실제 정책 파일도 `%windir%\System32\CodeIntegrity\CIPolicies\Active`에 존재한다. `CiTool.exe -lp -json`은 접근 거부(-2147024891)로 전체 정책 열거를 제공하지 않았지만, 이벤트 3077의 직접적인 정책 ID로 차단 주체를 식별했다. Node 실행 파일 자체의 Authenticode 상태는 `Valid`다. `.node` 파일은 2026-12-01 16:52에 작성됐고 같은 날 테스트는 40/40 통과했으므로 이번 문제를 Node ABI 오류로 해석할 근거가 없다. 정책 적용 시점 또는 평판 판정이 달라진 정확한 계기는 확인되지 않았다. OneDrive 경로가 직접 원인이라는 근거도 없다.

현재 바이너리는 빌드 산출물(`.pdb`, `.iobj` 등과 함께 존재)이며 서명되지 않았다. npm lock의 tarball 무결성 값은 로컬에서 생성된 `.node` 파일 자체의 서명 또는 신뢰성을 증명하지 않는다. 동일한 소스를 재빌드하거나 npm을 재설치해도 유효한 코드 서명을 자동으로 얻지 못하므로 현재 정책에서 성공을 보장하지 않는다. 보안 기능 비활성화, 예외 등록 시도, 정책 파일 변경, DLL 경로 이동은 수행하지 않았다. WSL은 이 PC에 미설치 상태다. 안전한 후속 경로는 신뢰 가능한 발급자의 서명된 호환 바이너리를 확인하거나, Windows 보안 정책을 유지한 별도 Linux 개발 환경을 사용한 뒤 Node 24에서 전체 테스트·개발 서버·Health Check를 다시 검증하는 것이다. [Microsoft 정책 ID 설명](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/operations/inbox-appcontrol-policies), [Microsoft Smart App Control FAQ](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions).

## 2026-12-02 `node:sqlite` 전환 및 해결 검증

환경: Windows 11, Node.js **24.22.3**, npm **11.19.1**, 내장 SQLite **3.54.1**. Smart App Control·NVM 정책·bcrypt·`schema.sql`·게임 규칙은 변경하지 않았다. `better-sqlite3@11.10.0`만 npm 의존성에서 제거하고 루트/백엔드 `engines.node`를 `>=24.22.3 <25`로 일치시켰다. `npm install --offline --no-audit --no-fund`는 성공했고 `npm ls --depth=0`에 `bcrypt@5.1.1` 유지 및 `better-sqlite3` 미설치를 확인했다. lockfile에는 새 SQLite 패키지가 없다.

백업: 원본 `backend/database/game.db`는 WAL 파일에 미반영 데이터가 있어 단순 파일 복사를 사용하지 않았다. `node:sqlite`의 `backup()`으로 `backend/database/phase-node-sqlite-backup-20261202.db`를 생성했다. 아래 표의 9개 테이블 모두 원본·백업·검증 복사본(스키마 초기화 후 재접속)에서 동일했다. 사용자 ID·비밀번호 해시의 SHA-256 비교값도 일치했으며 원본/복사본에서 `integrity_check=ok`, `foreign_key_check` 0건이다. 검증 복사본만 정리하고 백업과 원본은 유지했다. 첫 검증 스크립트는 상대 경로를 백엔드 기준으로 잘못 해석해 빈 테스트 DB를 만들었지만, 절대 경로로 수정해 재검증했고 그 빈 테스트 DB만 정리했다. 원본 DB는 이 과정에서 열람만 했다.

| users | stories | clues | choices | game_sessions | clue_unlocks | answer_attempts | story_likes | score_records |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 8 (공식 8, 사용자 0) | 60 | 48 | 3 | 12 | 4 | 0 | 0 |

어댑터는 `DatabaseSync`를 `allowExtension:false`, `timeout:5000`, 외래키 활성화, `readBigInts:false`로 연다. `pragma`는 사용 중인 안전한 구문만 허용한다. 행은 null prototype에서 일반 객체로 변환하고 `get()`의 미조회는 `undefined`, `all()`은 배열이다. `run()`의 `changes`/`lastInsertRowid`는 안전한 정수 number로 유지한다. 인증의 UNIQUE만 실제 확장 오류 코드 `2067`로 판별하며 CHECK `275`, FK `787`, 잠금 `5`는 중복 오류로 취급하지 않는다. 비동기·중첩 트랜잭션을 거절하고 BEGIN/COMMIT/ROLLBACK 실패 단계를 구분한다. Vitest 2의 구형 Vite 해석기는 `node:sqlite` 직접 import를 처리하지 못하므로 Node의 `createRequire`로 내장 모듈을 로드한다. 트랜잭션 동기 콜백의 반환값이 Promise이면 롤백하고 거절한다. `readBigInts:false`에서 JavaScript 안전 범위를 넘는 64비트 정수 조회는 `ERR_OUT_OF_RANGE`가 되며 별도 테스트에서 확인했다. 현행 스키마의 ID·카운트는 안전 범위 안에 있다.

| 명령/시나리오 | 실제 결과 | 상태 |
|---|---|---|
| `npm install --offline --no-audit --no-fund` | up to date; bcrypt 유지, better-sqlite3 제거 | PASS |
| `npm run db:init` (별도 DB) | 9개 테이블 생성 | PASS |
| `npm run db:seed` 두 번 (별도 DB) | 공식 스토리 삽입 8건 → 0건, 단서 60·선택지 48 | PASS |
| `npm test` | 기존 40개 + 어댑터 5개 = **45/45 통과** | PASS |
| `npm run build` | Vite 6.4.6, 1608개 모듈 변환 성공 | PASS |
| Express 개발 서버 | 별도 DB에서 기동, `localhost:3000/api/health` → `ok/ok` | PASS |
| Vite 개발 서버·프록시 | `localhost:5173/api/health` → `ok/ok`, `/stories/community` HTML 200 | PASS |
| README의 `npm run dev` | Node 24 직접 경로로 두 서버 동시 기동; 직접/프록시 Health Check `ok/ok`, 홈 HTML 200 | PASS |
| 실제 HTTP 인증·공식 게임 | 사용자 A/B 가입·로그인·`/auth/me`, 공식 목록 8건, B가 공식 스토리 1회 제출로 `CLEARED` | PASS |
| 실제 HTTP 사용자 스토리 | A가 생성·게시, B 공개 조회·단서 열람·1회 제출 `CLEARED`; 공개 응답에 해설/단서 본문 없음 | PASS |
| 프로덕션 서버 | 별도 DB·포트 3100에서 Health Check `ok/ok`, 사용자 스토리 HTML 200·공개 목록 1건 | PASS |
| 기존 DB 복사본 | 초기화·재접속 후 9개 테이블 건수, 사용자 해시, 무결성·외래키 상태 보존 | PASS |

실제 HTTP 검증은 `DATABASE_PATH=./database/node-sqlite-smoke.db`의 테스트 전용 DB에서 수행했다. PowerShell 5.1의 한글 JSON 기본 인코딩으로 첫 사용자 스토리 요청이 중복 선택지 400을 반환하여 요청 본문을 명시적 UTF-8 바이트로 재전송했고 게시·게임 결과가 정상임을 확인했다. Vite의 esbuild 사전 번들은 Codex 파일 접근 샌드박스 안에서 상위 디렉터리 접근 거부로 실패했으나, 같은 명령을 제한 밖에서 실행하자 정상 기동했다. 이는 SQLite 드라이버나 Smart App Control 추가 차단이 아니며 CodeIntegrity 새 차단 이벤트도 없었다. 이 검증에서 앱 코드의 Vite 설정은 변경하지 않았다. 별도의 `node-sqlite-run-dev.db`로 README의 `npm run dev` 명령도 검증했다. 두 서버를 종료한 후 테스트 DB와 진단 로그는 정리했으며 기존 DB와 백업은 유지했다. JCloud의 Node 24 제공 여부와 실제 외부 배포는 아직 확인하지 않았다. `node:sqlite`는 Node 24.22.3에서 Stability 1.2(Release candidate)이므로 런타임 업그레이드 시 호환성 테스트가 필요하다.

## 2026-12-03 6단계·SQLite 전환·UI 개선 인계 검증

환경: Windows 11, PowerShell, `feature/story-editor`, Node.js **24.22.3**, npm **11.19.1**. Node 24의 직접 설치 경로를 PATH 앞에 두고 실행했다. 기존 DB, 백업, 스키마, API, 인증 및 게임 코드는 이번 문서 정리에서 변경하지 않았다. 6단계 구현·드라이버 전환의 세부 근거와 과거 실패/해결 기록은 위 절에 유지한다.

| 항목 | 명령 또는 근거 | 실제 결과 | 상태 |
|---|---|---|---|
| 백엔드 전체 회귀 | `& "$node24\npm.cmd" test` | 6개 테스트 파일, **45/45 통과** (인증 9, 스토리 8, 게임 12, 사용자 스토리 9, SQLite 어댑터 5, Health 2) | PASS |
| 프론트엔드 프로덕션 빌드 | `& "$node24\npm.cmd" run build` | Vite 6.4.6, 1609개 모듈 변환, 빌드 성공 | PASS |
| 사용자 직접 UI 검증 | 사용자가 직접 보고한 23개 항목 | **20개 완료**, 아래 3개는 직접 검증 미실시 | 사용자 보고 |
| 로그인 후 상단바 제작 버튼 제거 | 사용자 직접 검증 | 실행하지 않음. 소스에는 해당 헤더 링크가 없음 | 미검증 |
| UI 개선 이후 자동화 테스트 전체 통과 | 사용자 직접 검증 | 사용자는 미실시. 위 `npm test` 재실행에서 45/45 통과 | 직접 검증 미실시 / 자동화 PASS |
| PC 및 모바일 반응형 UI | 사용자 직접 검증 | 실행하지 않음. CSS에 모바일 규칙은 있으나 기기별 배치는 미확인 | 미검증 |

위 20개 직접 검증 완료 항목의 개별 목록과 브라우저·기기 조건은 제공되지 않았다. 따라서 항목별 PASS로 추정하지 않는다. 추가 수동 검증은 사용자의 요청에 따라 수행하지 않는다. 테스트 실행 중 롤백 확인용 강제 DB 오류 로그가 출력됐지만 테스트 실패는 없었다. `npm test`는 테스트 전용 인메모리 DB를 사용한다.

## 2026-12-20 배포 준비·7단계(점수·랭킹·좋아요·기록) 검증

환경: Windows 11, `feature/scoring-ranking`, Node.js **24.22.3**, npm **11.19.1**. 실제 `game.db`는 쓰지 않았고, HTTP 검증은 스크래치 폴더의 임시 DB로만 수행한 뒤 삭제했다.

| 항목 | 준비 상태 → 수행 동작 | 예상 결과 | 실제 결과 |
|---|---|---|---|
| 백엔드 전체 회귀 | `npm test` | 전체 통과 | 7개 파일 **60/60 통과** (기존 46 + 7단계 14). `Error: forced`는 롤백 검증용 강제 오류 |
| 프론트엔드 빌드 | `npm run build` | 성공 | Vite 6.4.6, 1612개 모듈 변환 성공 |
| HTTP 전용 운영 모드 | `NODE_ENV=production USE_HTTPS=0`, 임시 DB → 가입·로그인·`/me` | 쿠키에 Secure 없음, 로그인 유지 | PASS. CSP에 `upgrade-insecure-requests` 없음 |
| 공식 첫 도전 점수 | 공식 사건 첫 세션에서 정답 제출 | 기본 점수 × 난이도 배율이 같은 트랜잭션에서 `score_records`에 저장 | PASS (예: 보통 2회 성공 105점, 첫 도전 실패 0점 기록) |
| 점수 대상 제외 | 재도전·사용자 스토리에서 정답 | `scoreEarned: null`, 점수 행 없음 | PASS |
| 중복 요청 | 같은 `requestId`로 마지막 답 재전송 | 같은 응답 재사용, 점수 1건 | PASS |
| 처리 도중 오류 | `score_records` INSERT를 트리거로 강제 실패 | 세션·제출 기록 모두 롤백, 재시도 시 정상 기록 | PASS |
| 과거 기록 보완 | 점수 없이 끝난 공식 첫 도전 세션 → `backfillScores` 2회 | 1회차 2건, 2회차 0건 | PASS (실제 DB에는 실행하지 않음) |
| 랭킹 | 5명 기록 → `GET /api/rankings` | 점수 합계 → 성공 수 → 사용자 ID 순, 비회원 `myRank=null` | PASS, 잘못된 page/limit 400 |
| 좋아요 | 비로그인·Origin 없음·본인 스토리·비공개 스토리 | 401·403·403·404, 데이터 변화 없음 | PASS. 같은 PUT/DELETE 반복은 1번만 반영 |
| 개인 기록·통계 | 본인/타인 세션 혼합 → history·stats | 본인 세션만, 상태 필터, DB 계산 통계 | PASS, 비로그인 401, 잘못된 status 400 |
| 실제 HTTP 흐름 | 임시 DB 운영 서버 + 2개 계정으로 게임·좋아요·랭킹·기록 | 응답 값 일치, `/ranking`·`/mypage/history` HTML 200 | **19/19 PASS** |

브라우저 화면(랭킹 표, 플레이 기록, 좋아요 버튼, 결과 화면 점수, 모바일 배치)은 이 날짜에 직접 클릭으로 확인하지 않았다. JCloud 배포도 아직 수행하지 않았다.

### 2026-12-20 배포 후 발견: HTTP 배포에서 정답 제출 멈춤

| 항목 | 준비 상태 → 수행 동작 | 예상 결과 | 실제 결과 |
|---|---|---|---|
| 배포 사이트 정답 제출 (수정 전) | `http://s.jedutools.io:20157`에서 선택지 고른 뒤 제출 | 판정 후 다음 단계 | **FAIL** — 버튼이 "처리 중…"에서 멈춤. 요청은 서버로 가지 않아 제출 기회는 줄지 않음 |
| 원인 확인 | 헤드리스 Edge로 배포 주소와 localhost 비교 | — | 배포 주소는 `isSecureContext=false`, `crypto.randomUUID` 없음. localhost는 보안 컨텍스트로 취급되어 개발 중에는 드러나지 않음 |
| 수정 | `frontend/src/utils/requestId.js`: `randomUUID`가 없으면 `crypto.getRandomValues`로 UUID v4 생성, 생성 코드를 `try` 안으로 이동 | — | 대체 경로 ID 10,000개 모두 서버 검증식 통과·중복 없음 |
| 수정 후 비보안 환경 재현 | 임시 DB 운영 서버 + 가짜 호스트 `thirdguess.test`(비보안 출처)에서 실제 버튼 클릭 | 오답 안내, 제출 1회 기록 | PASS, JS 예외 없음 |

### 2026-12-20 배포 사이트 사용자 직접 확인 (`http://s.jedutools.io:20157`)

수정본(`index-BbY4Gycf.js`, 커밋 `1ac0232`)이 배포된 것을 확인한 뒤 사용자가 직접 확인한 결과다.

| 항목 | 환경 | 실제 결과 |
|---|---|---|
| 정답 제출 후 다음 단계 진행 | 모바일 브라우저 | PASS — "처리 중…"에서 멈추지 않음 |
| 랭킹·플레이 기록·좋아요 표시 반영 | 모바일 브라우저 | PASS |
| 다른 기기·다른 계정에서 서버 반영 확인 | PC, 모바일과 다른 계정 | PASS — 모바일에서 한 플레이 결과가 PC에서도 보임 |

### 2026-12-20 보고서 작성 전 재검증과 화면 캡처

| 항목 | 준비 상태 → 수행 동작 | 예상 결과 | 실제 결과 |
|---|---|---|---|
| 백엔드 전체 회귀 | `npm test` | 전체 통과 | 7개 파일 **60/60 통과** |
| 보고서 화면 캡처 | 임시 DB 운영 서버(`USE_HTTPS=0`) + 시연 계정 5개 기록을 실제 API로 생성 → 헤드리스 Edge로 14개 화면 촬영(로그인 실패 입력, 오답 제출, 게시 버튼 클릭은 실제 조작) | 각 화면 정상 표시 | PASS, JS 예외 없음. 임시 DB는 배포 DB와 무관 |
| 배포 사이트 비로그인 화면 | `http://s.jedutools.io:20157` 홈·공식 사건 목록 캡처, `/api/health` | 정상 표시 | PASS, `ok/ok` |

보고서는 `docs/report/report.html`에서 `node docs/report/build-pdf.mjs`로 `docs/report.pdf`(21쪽)를 생성했다.

### 2026-12-20 남은 사용자 직접 확인 항목 (2026-12-03 미검증 3개)

사용자가 직접 확인하고 보고한 결과다. 기기·브라우저 종류와 접속 주소(로컬 또는 배포)는 보고되지 않았다.

| 항목 | 환경 | 실제 결과 |
|---|---|---|
| 로그인 후 상단바 제작 버튼 제거 | PC | PASS — 상단바는 공식 스토리·사용자 스토리·랭킹·사용자 정보·로그아웃뿐 |
| PC 및 모바일 반응형 UI | 휴대폰 | PASS — 휴대폰 화면 배치 문제 없음(사용자 확인). PC 배치는 같은 날 데스크톱 해상도 화면 캡처 14개(위 '보고서 작성 전 재검증' 절)로 확인 |
| UI 개선 이후 자동화 테스트 전체 통과 | — | 사용자 직접 실행은 없음. 같은 날 `npm test` 7개 파일 60/60 통과로 대신함 |

이로써 2026-12-03 사용자 직접 UI 검증 23개 항목은 모두 확인됐다(23/23).
