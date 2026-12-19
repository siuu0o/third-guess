#!/usr/bin/env bash
# THE THIRD GUESS - JCloud(Ubuntu 24.04) 배포 스크립트. 여러 번 실행해도 기존 DB와 .env를 유지한다.
# 사용법: bash jcloud-setup.sh <APP_ORIGIN> [PORT]
#   예) bash jcloud-setup.sh http://113.198.66.75:10131 3000
set -euo pipefail

APP_ORIGIN_ARG="${1:?APP_ORIGIN이 필요합니다. 예: http://113.198.66.75:10131}"
APP_PORT="${2:-3000}"
REPO_URL="https://github.com/siuu0o/third-guess.git"
BRANCH="main"
APP_DIR="$HOME/three-guess"
NODE_MAJOR=24
SERVICE=third-guess

echo "== 1. 시스템 패키지 (bcrypt 네이티브 빌드용) =="
sudo apt-get update -y
sudo apt-get install -y git curl build-essential python3 openssl libcap2-bin

echo "== 2. Node.js ${NODE_MAJOR} (nvm) =="
export NVM_DIR="$HOME/.nvm"
if [ ! -s "$NVM_DIR/nvm.sh" ]; then
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
fi
# shellcheck disable=SC1091
. "$NVM_DIR/nvm.sh"
nvm install "$NODE_MAJOR"
nvm alias default "$NODE_MAJOR"
NODE_BIN="$(nvm which "$NODE_MAJOR")"
echo "node: $("$NODE_BIN" --version) ($NODE_BIN), npm: $(npm --version)"

echo "== 3. 소스 코드 =="
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" checkout "$BRANCH"
  git -C "$APP_DIR" pull --ff-only origin "$BRANCH"
  echo "commit: $(git -C "$APP_DIR" rev-parse --short HEAD)"
elif [ -f "$APP_DIR/package.json" ]; then
  echo "업로드된 소스 사용: $APP_DIR"
else
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"

echo "== 4. 의존성 설치, 테스트, 빌드 =="
npm ci
npm test
npm run build

echo "== 5. 운영 환경변수 (backend/.env) =="
ENV_FILE="$APP_DIR/backend/.env"
if [ ! -f "$ENV_FILE" ]; then
  umask 077
  cat > "$ENV_FILE" <<EOF
PORT=${APP_PORT}
NODE_ENV=production
DATABASE_PATH=./database/game.db
JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRES_IN=1h
APP_ORIGIN=${APP_ORIGIN_ARG}
TRUST_PROXY=0
USE_HTTPS=0
EOF
  echo "새 .env 생성"
else
  sed -i "s|^APP_ORIGIN=.*|APP_ORIGIN=${APP_ORIGIN_ARG}|; s|^PORT=.*|PORT=${APP_PORT}|" "$ENV_FILE"
  echo "기존 .env 유지 (APP_ORIGIN, PORT만 갱신)"
fi
chmod 600 "$ENV_FILE"

echo "== 6. DB 초기화와 공식 스토리 (기존 데이터 유지) =="
npm run db:init
npm run db:seed

echo "== 7. systemd 서비스 =="
if [ "$APP_PORT" -lt 1024 ]; then
  # 1024 미만 포트(예: 80)를 root 없이 열 수 있도록 node 실행 파일에 권한 부여
  sudo setcap 'cap_net_bind_service=+ep' "$(readlink -f "$NODE_BIN")"
fi
sudo tee "/etc/systemd/system/${SERVICE}.service" >/dev/null <<EOF
[Unit]
Description=THE THIRD GUESS
After=network.target

[Service]
User=$(whoami)
WorkingDirectory=${APP_DIR}/backend
ExecStart=${NODE_BIN} src/server.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable "$SERVICE"
sudo systemctl restart "$SERVICE"

echo "== 8. 헬스체크 =="
for _ in $(seq 1 15); do
  if curl -fsS "http://localhost:${APP_PORT}/api/health"; then echo; echo "배포 완료: ${APP_ORIGIN_ARG}"; exit 0; fi
  sleep 1
done
echo "헬스체크 실패. 로그: sudo journalctl -u ${SERVICE} -n 50" >&2
exit 1
