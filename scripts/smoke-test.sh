#!/usr/bin/env bash
# End-to-end test through the frontend. Works locally and on EKS.
#   bash scripts/smoke-test.sh http://localhost:3000
#   bash scripts/smoke-test.sh http://<frontend-elb-hostname>
BASE=${1:?"usage: bash scripts/smoke-test.sh <base-url>"}
FAIL=0
U="tester$RANDOM"
# api METHOD PATH [JSON]  -> prints response body
api() { curl -s -m 10 -X "$1" -H 'Content-Type: application/json' ${3:+-d "$3"} "$BASE/api$2"; }
# js 'expression using d' -> reads JSON from stdin, prints the expression's value
js() { node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{const d=JSON.parse(s);console.log(eval(process.argv[1]))}catch(e){console.log("ERR")}})' "$1"; }
check() { if [ "$2" = "true" ]; then echo "PASS  $1"; else echo "FAIL  $1"; FAIL=$((FAIL+1)); fi; }

DOWN=$(api GET /services | js 'Object.entries(d).filter(([k,v])=>v!=="up").map(([k])=>k).join(",")')
check "all 11 backend services healthy (down: $DOWN)" "$([ -z "$DOWN" ] && echo true || echo false)"
check "user-service: join"            "$(api POST /users "{\"username\":\"$U\"}" | js 'd.username==="'$U'"')"
check "quote-service: quote"          "$(api GET /quote | js '!!d.quote')"
check "mood-service: mood 5 -> 45min" "$(api POST /mood "{\"user\":\"$U\",\"mood\":5}" | js 'd.suggestedMinutes===45')"
TID=$(api POST /tasks "{\"user\":\"$U\",\"title\":\"write report\"}" | js 'd.id')
check "task-service: add + done"      "$(api POST /tasks/$TID/done '{}' | js 'd.done===true')"
F=$(api POST /focus/complete "{\"user\":\"$U\",\"minutes\":50}")
check "focus-service -> xp-service"   "$(echo "$F" | js 'd.xp.xp===100&&d.xp.level===2')"
check "focus-service -> streak"       "$(echo "$F" | js 'd.streak.current===1')"
check "focus-service -> badges"       "$(echo "$F" | js 'd.newBadges.some(b=>b.id==="first-focus")')"
check "notification-service: inbox"   "$(api GET /notifications/$U | js 'd.length>=2')"
check "leaderboard-service: ranked"   "$(api GET /leaderboard | js 'd.filter(e=>e.user==="'$U'").length===1')"
check "analytics-service: summary"    "$(api GET /analytics/$U | js 'd.focus.sessions===1&&d.tasks.done===1&&d.xp.xp===100')"
echo
if [ $FAIL -gt 0 ]; then echo "$FAIL check(s) FAILED"; exit 1; else echo "All checks passed"; fi
