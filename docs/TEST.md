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
- 공식 스토리, 인증, 게임, 단서 해금은 1단계 범위 밖이라 이번 검증에 포함되지 않았다.
