#!/usr/bin/env bash
# Runs all 13 services on this machine with plain Node.js (no Docker needed). App: http://localhost:3000
# Usage:  bash scripts/run-local.sh         (start)
#         bash scripts/run-local.sh stop    (stop what this script started)
cd "$(dirname "$0")/.." || exit 1
ROOT=$(pwd)
PIDFILE=scripts/.local-pids

if [ "$1" = "stop" ]; then
  if [ -f "$PIDFILE" ]; then xargs kill < "$PIDFILE" 2>/dev/null; rm -f "$PIDFILE"; echo "Stopped."; else echo "Nothing to stop."; fi
  exit 0
fi
[ -f "$PIDFILE" ] && { echo "Already running. Stop first: bash scripts/run-local.sh stop"; exit 1; }

# Tell every service where its neighbours live (on Kubernetes the built-in defaults are used instead)
export USER_URL=http://localhost:3001 TASK_URL=http://localhost:3002 FOCUS_URL=http://localhost:3003
export XP_URL=http://localhost:3004 STREAK_URL=http://localhost:3005 BADGE_URL=http://localhost:3006
export QUOTE_URL=http://localhost:3007 LEADERBOARD_URL=http://localhost:3008
export NOTIFY_URL=http://localhost:3009 ANALYTICS_URL=http://localhost:3010
export MOOD_URL=http://localhost:3011 GATEWAY_URL=http://localhost:8081

mkdir -p scripts/.logs
for entry in services/user-service:3001 services/task-service:3002 services/focus-service:3003 \
  services/xp-service:3004 services/streak-service:3005 services/badge-service:3006 \
  services/quote-service:3007 services/leaderboard-service:3008 services/notification-service:3009 \
  services/analytics-service:3010 services/mood-service:3011 services/api-gateway:8081 frontend:3000; do
  dir=${entry%%:*}; port=${entry##*:}
  ( cd "$dir" && PORT=$port exec node server.js > "$ROOT/scripts/.logs/$(basename "$dir").log" 2>&1 ) &
  echo $! >> "$PIDFILE"
  printf 'started %-32s on port %s\n' "$dir" "$port"
done
echo; echo "Open http://localhost:3000   (stop: bash scripts/run-local.sh stop)"
