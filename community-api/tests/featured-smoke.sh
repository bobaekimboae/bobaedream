#!/usr/bin/env bash
# 인기글 지정 API 시험(SQLite + PHP 내장 서버). 사용: bash tests/featured-smoke.sh  (composer install 후)
set -u
cd "$(dirname "$0")/.."
php tests/featured-rules.php || exit 1
export APP_KEY="base64:$(head -c 32 /dev/urandom | base64)" APP_ENV=testing APP_DEBUG=${APP_DEBUG:-false} DB_CONNECTION=sqlite DB_DATABASE="$PWD/database/featured-smoke.sqlite" COMMUNITY_ORIGINS=http://localhost:5195 CACHE_STORE=array
rm -f database/featured-smoke.sqlite && touch database/featured-smoke.sqlite
php artisan migrate --force -q && php artisan db:seed --force -q || exit 1
FX=$(php tests/make-featured-fixtures.php) || exit 1
j() { echo "$FX" | php -r '$d=json_decode(stream_get_contents(STDIN),true); $k=explode(".",$argv[1]); foreach($k as $x) $d=$d[$x]; echo $d;' "$1"; }
S=$(j staff); M=$(j manager); U=$(j user); P1=$(j ids.main.0); P2=$(j ids.main.1); P3=$(j ids.main.2); P4=$(j ids.main.3)
ASK=$(j ids.ask); REP=$(j ids.report); ADU=$(j ids.adult); POL=$(j ids.politics); OLD=$(j ids.old)
php -S 127.0.0.1:8788 -t public >/dev/null 2>&1 & SRV=$!; trap 'kill $SRV' EXIT; sleep 1
H='http://127.0.0.1:8788/api/community'; pass=0; fail=0
t() { if [[ "$3" == *"$2"* ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "실패: $1 → $3"; fi; }
req() { curl -s -o /tmp/fsmoke.out -w '%{http_code}' -X "$1" "$H$2" -H 'Accept: application/json' -H 'Content-Type: application/json' ${3:+-H "Authorization: Bearer $3"} ${4:+-d "$4"}; echo " $(cat /tmp/fsmoke.out)"; }
id() { sed -E 's/^[0-9]+ //' | php -r 'echo json_decode(stream_get_contents(STDIN),true)["data"]["id"];'; }
dbphp() { php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); '"$1"; }
st() { dbphp "echo App\\Models\\FeaturedEntry::find($1)->status;"; }

t '로그인 없이 관리자 401' '401' "$(req GET /admin/featured)"
t '일반 회원 403' '403' "$(req GET /admin/featured "$U")"
t '운영팀 목록' '200 {"data":[]' "$(req GET /admin/featured "$S")"
E1=$(req POST /admin/featured "$S" "{\"post_id\":$P1,\"placement\":\"main\",\"mode\":\"featured\"}"); t '메인 추천 201' '201' "$E1"; t '안내 문구' '"message":"지정했어요."' "$E1"
E1=$(echo "$E1" | id)
t '중복 409' '409' "$(req POST /admin/featured "$S" "{\"post_id\":$P1,\"placement\":\"main\",\"mode\":\"featured\"}")"
req POST /admin/featured "$S" "{\"post_id\":$P2,\"placement\":\"main\",\"mode\":\"featured\"}" >/dev/null; sleep 1
req POST /admin/featured "$S" "{\"post_id\":$P3,\"placement\":\"main\",\"mode\":\"featured\"}" >/dev/null; sleep 1
F4=$(req POST /admin/featured "$S" "{\"post_id\":$P4,\"placement\":\"main\",\"mode\":\"featured\"}")
t '4번째 = 가장 오래된 것 내려감' "\"dropped_id\":$E1" "$F4"; t '내려감 안내' '가장 오래된 지정이 내려갔어요' "$F4"
t '내려간 항목 removed' 'removed' "$(st $E1)"
t '신고 중 글 422' '"code":"blocked"' "$(req POST /admin/featured "$S" "{\"post_id\":$REP,\"placement\":\"main\",\"mode\":\"featured\"}")"
t '성인 글 메인 422' '성인' "$(req POST /admin/featured "$S" "{\"post_id\":$ADU,\"placement\":\"main\",\"mode\":\"pinned\"}")"
t '성인 글 게시판 201' '201' "$(req POST /admin/featured "$S" "{\"post_id\":$ADU,\"placement\":\"board\",\"mode\":\"featured\"}")"
t '기간 0 422' 'invalid_hours' "$(req POST /admin/featured "$S" "{\"post_id\":$ASK,\"placement\":\"board\",\"mode\":\"featured\",\"hours\":0}")"
t '매니저 남의 게시판 403' '403' "$(req POST /admin/featured "$M" "{\"post_id\":$ASK,\"placement\":\"board\",\"mode\":\"featured\"}")"
R=$(req POST /admin/featured "$M" "{\"post_id\":$ASK,\"placement\":\"main\",\"mode\":\"pinned\"}"); t '매니저 메인 = 요청' '"status":"requested"' "$R"; t '요청 안내' '검토 요청' "$R"
RID=$(echo "$R" | id)
t '매니저 승인 403' '403' "$(req POST /admin/featured/$RID/approve "$M")"
t '운영팀 승인' '"status":"live"' "$(req POST /admin/featured/$RID/approve "$S")"
t '이미 승인됨 409' '409' "$(req POST /admin/featured/$RID/reject "$S")"
B=$(req POST /admin/featured "$M" "{\"post_id\":$P1,\"placement\":\"board\",\"mode\":\"featured\"}"); t '매니저 내 게시판 201' '201' "$B"; BID=$(echo "$B" | id)
SW=$(req POST /admin/featured "$M" "{\"post_id\":$P1,\"placement\":\"board\",\"mode\":\"pinned\"}"); t '추천 → 고정 바꾸기' '201' "$SW"
t '예전 지정 해제' 'removed' "$(st $BID)"
PU=$(req GET '/popular?placement=main')
t '공개 인기글 200' '"pinned":[{"id":'"$ASK" "$PU"; t '배지' '"badge":"인기"' "$PU"
t '자동 순위에 정치 없음' 'true' "$(echo "$PU" | sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]; echo in_array('"$POL"', array_column($d["ranked"],"id"))?"false":"true";')"
t '72시간 지난 글 없음' 'true' "$(echo "$PU" | sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]; echo in_array('"$OLD"', array_column($d["ranked"],"id"))?"false":"true";')"
t '게시판 인기글엔 정치 포함' "\"id\":$POL" "$(req GET '/popular?placement=board&board=dynamic')"
LIST=$(req GET '/admin/featured?placement=main&mode=featured&status=live' "$S")
IDS=$(echo "$LIST" | sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]; usort($d, fn($a,$b)=>$a["position"]<=>$b["position"]); echo json_encode(array_reverse(array_column($d,"id")));')
t '순서 바꾸기' '"position":1' "$(req PUT /admin/featured/reorder "$S" "{\"placement\":\"main\",\"mode\":\"featured\",\"ids\":$IDS}")"
t '일부만 보내면 409' 'stale_order' "$(req PUT /admin/featured/reorder "$S" "{\"placement\":\"main\",\"mode\":\"featured\",\"ids\":[1]}")"
FIRST=$(echo "$IDS" | php -r 'echo json_decode(stream_get_contents(STDIN))[0];')
t '기간 수정' '"message":"고쳤어요."' "$(req PATCH /admin/featured/$FIRST "$S" '{"hours":48,"display_title":"편집 제목"}')"
t '편집 제목이 공개 화면에' '"title":"편집 제목"' "$(req GET '/popular?placement=main')"
dbphp "App\\Models\\Post::find($P2)->update(['report_pending'=>true]);"
t '스케줄러 자동 해제' '자동 해제 1' "$(php artisan community:featured-tick)"
t '해제 기록' '"action":"auto_remove"' "$(req GET /admin/featured/logs "$S")"
t '0.5시간은 거절' 'invalid_hours' "$(req PATCH /admin/featured/$FIRST "$S" '{"hours":0.5}')"
ACT=$(req GET '/admin/featured?active=1' "$S"); t '살아 있는 지정 한 번에(active=1)' '"status":"live"' "$ACT"; t '목록에 created_at' '"created_at":"' "$ACT"; t '목록에 글 숫자' '"likes":' "$ACT"
t '상태 여러 개(쉼표)' '200' "$(req GET '/admin/featured?status=requested,live' "$S")"
t '관리자 해제' '"status":"removed"' "$(req DELETE /admin/featured/$FIRST "$S" '{"reason":"시험"}')"
t '매니저 메인 해제 403' '403' "$(req DELETE /admin/featured/$RID "$M")"
echo "통과 $pass 실패 $fail"; rm -f database/featured-smoke.sqlite; [ $fail -eq 0 ]
