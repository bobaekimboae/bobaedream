#!/usr/bin/env bash
# 로컬 시험: SQLite 로 표를 만들고 PHP 내장 서버를 띄워 관리자 흐름(편집 → 검사 → 배포 → 되돌리기)과 사용자 응답을 확인한다.
# 사용: bash tests/smoke.sh   (vendor 가 있어야 함. 시안 저장소에서는 community-api/vendor 링크)
set -u
cd "$(dirname "$0")/.."
TOKEN="smoke-$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')"   # 시험마다 새로 만든다(파일에 남지 않음)
export APP_KEY="base64:$(head -c 32 /dev/urandom | base64)" APP_ENV=testing APP_DEBUG=${APP_DEBUG:-false} DB_CONNECTION=sqlite DB_DATABASE="$PWD/database/smoke.sqlite" CACHE_STORE=array CATEGORY_ADMIN_TOKEN="$TOKEN" CATEGORY_ORIGINS=http://localhost:5210
rm -f database/smoke.sqlite && touch database/smoke.sqlite
php artisan migrate --force -q && php artisan db:seed --class='BbCategory\Database\Seeders\DatabaseSeeder' --force -q || exit 1
PORT=${PORT:-8791}
php -S 127.0.0.1:$PORT -t public >/dev/null 2>&1 & SRV=$!; trap 'kill $SRV' EXIT; sleep 1
H="http://127.0.0.1:$PORT/api"; pass=0; fail=0
t() { local name=$1 want=$2 got=$3; if [[ "$got" == *"$want"* ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "실패: $name → ${got:0:300}"; fi; }
n() { if [[ "$2" != *"$3"* ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "실패: $1 → ${2:0:300}"; fi; }
req() { curl -s -o /tmp/cat-smoke.out -w '%{http_code}' -X "$1" "$H$2" -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'X-Admin-Name: 시험' ${3:+-H "Authorization: Bearer $3"} ${4:+-d "$4"}; echo " $(cat /tmp/cat-smoke.out)"; }
jq_() { sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true); $p=explode(".",$argv[1]); foreach($p as $k){$d=$d[$k]??null;} echo is_array($d)?json_encode($d,JSON_UNESCAPED_UNICODE):$d;' "$1"; }
id_of() { req GET /admin/categories "$TOKEN" | sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]; foreach($d as $c) if($c["code"]===$argv[1]) echo $c["id"];' "$1"; }

# 사용자 화면
t '배포본 트리' '"version":1' "$(req GET /categories)"
t '1뎁스 순서: 중고차 먼저' '"tree":[{"code":"usedcar"' "$(req GET /categories)"
n '준비 노드는 숨김' "$(req GET /categories)" '"boat"'
n '시범 노드는 기본 숨김' "$(req GET /categories)" '"ev"'
t '시범 포함' '"code":"ev"' "$(req GET '/categories?pilot=1')"
t '올드카 조건 → 검색 필터' 'model_year <= '"$(( $(TZ=Asia/Seoul date +%Y) - 25 ))" "$(req GET /categories/oldcar/schema)"
t '올드카는 중고차 필드를 씀' '"key":"maker","label":"제조사"' "$(req GET /categories/oldcar/schema)"
t '지게차 바로가기 → 소속 자재운반장비' '"shortcut":{"from":"construction-forklift","to":"forklift"}' "$(req GET /categories/construction-forklift/schema)"
t '건설기계 퀵필터에 지게차' '"code":"forklift","name":"지게차","kind":"shortcut"' "$(req GET /categories/construction/schema)"
t '트럭 하위는 부모 칩을 물려받음' '"chips":[{"key":"truck_format"' "$(req GET /categories/truck-cargo/schema)"
n '트레일러는 세부형식을 숨김' "$(req GET /categories/truck-trailer/schema | jq_ data.fields.filter)" 'truck_subtype'
t '버스는 물려받지 않음(인승)' '"chips":[{"key":"maker","label":"제조사"},{"key":"seats"' "$(req GET /categories/bus/schema)"
t '세부형식은 형식 뒤' '"parent_key":"truck_format"' "$(req GET /categories/truck/schema)"
t '없는 코드 404' '404' "$(req GET /categories/nope/schema)"
t 'CORS 허용 주소' 'Access-Control-Allow-Origin: http://localhost:5210' "$(curl -s -D - -o /dev/null -H 'Origin: http://localhost:5210' $H/categories)"
n 'CORS 다른 주소 막음' "$(curl -s -D - -o /dev/null -H 'Origin: https://evil.example' $H/categories)" 'Access-Control-Allow-Origin'

# 관리자 인증
t '토큰 없음 401' '401' "$(req GET /admin/categories)"
t '틀린 토큰 401' '401' "$(req GET /admin/categories wrong-token)"
t '편집본 목록' '"code":"usedcar"' "$(req GET /admin/categories "$TOKEN")"
t '처음엔 바뀐 곳 없음' '"changed":false' "$(req GET /admin/diff "$TOKEN")"

# 노드 만들기 · 검사
t '잘못된 주소 이름 422' '"fields":["code"]' "$(req POST /admin/categories "$TOKEN" '{"code":"Bad Code","name":"x","kind":"primary"}')"
t '겹치는 주소 이름 422' '"fields":["code"]' "$(req POST /admin/categories "$TOKEN" '{"code":"usedcar","name":"x","kind":"primary"}')"
OUT=$(req POST /admin/categories "$TOKEN" '{"code":"jdm","name":"JDM","kind":"theme","parent_id":'"$(id_of theme)"',"status":"open"}')
t '테마 노드 만들기 201' '201' "$OUT"; JDM=$(echo "$OUT" | jq_ data.id)
t '바뀐 곳 생김' '"changed":true' "$(req GET /admin/diff "$TOKEN")"
t '조건 없는 테마 → 검사 오류' '"code":"rule_missing"' "$(req GET /admin/validate "$TOKEN")"
t '오류 있으면 배포 막음 422' '"code":"release_invalid"' "$(req POST /admin/releases "$TOKEN" '{"note":"막혀야 함"}')"
t '막힌 이유 목록' '"issues":[{"level":"error","node":"jdm"' "$(req POST /admin/releases "$TOKEN" '{}')"
t '없는 칸 조건 → 오류' '"code":"rule_field"' "$(req PATCH /admin/categories/$JDM "$TOKEN" '{"rule":{"all":[{"field":"origin_country","op":"=","value":"JP"}]}}' >/dev/null; req GET /admin/validate "$TOKEN")"
t '조건 고치기' '200' "$(req PATCH /admin/categories/$JDM "$TOKEN" '{"rule":{"all":[{"field":"vehicle_type","op":"=","value":"CAR"},{"field":"maker","op":"in","value":["toyota","nissan","honda"]}]}}')"
t '검사 통과' '"errors":0' "$(req GET /admin/validate "$TOKEN")"
t '자기 아래로 옮기기 막음' '"code":"cycle"' "$(req PATCH /admin/categories/$(id_of truck) "$TOKEN" '{"parent_id":'"$(id_of truck-cargo)"'}')"

# 바로가기 검사
SC=$(req POST /admin/categories "$TOKEN" '{"code":"camping-shortcut","name":"캠핑카","kind":"shortcut","status":"open"}' | jq_ data.id)
t '대상 없는 바로가기 → 오류' '"code":"shortcut_target"' "$(req GET /admin/validate "$TOKEN")"
t '바로가기에 필드 배치 막음' '"code":"shortcut_fields"' "$(req PUT /admin/categories/$SC/fields "$TOKEN" '{"items":[{"field_key":"maker","usage":"filter"}]}')"
t '공개 중 노드 지우기 막음' '"code":"is_open"' "$(req DELETE /admin/categories/$SC "$TOKEN")"
t '닫고 지우기' '204' "$(req PATCH /admin/categories/$SC "$TOKEN" '{"status":"closed"}' >/dev/null; req DELETE /admin/categories/$SC "$TOKEN")"
t '하위 있는 노드 지우기 막음' '"code":"has_children"' "$(req DELETE /admin/categories/$(id_of camping) "$TOKEN")"
t '바로가기가 가리키는 노드 지우기 막음' '"code":"has_shortcut"' "$(req PATCH /admin/categories/$(id_of forklift) "$TOKEN" '{"status":"closed"}' >/dev/null; req DELETE /admin/categories/$(id_of forklift) "$TOKEN")"
req PATCH /admin/categories/$(id_of forklift) "$TOKEN" '{"status":"open"}' >/dev/null

# 필드 사전 · 배치
t '선택지 없는 칸도 배열' '"key":"price","label":"가격","type":"range","unit":"만원","parent_key":null,"options":[]' "$(req GET /admin/fields "$TOKEN")"
t '선택형인데 선택지 없음 422' '"code":"options_required"' "$(req POST /admin/fields "$TOKEN" '{"key":"origin_country","label":"원산지","type":"select"}')"
t '기본 칸 이름은 못 씀 422' '"fields":["key"]' "$(req POST /admin/fields "$TOKEN" '{"key":"price","label":"가격","type":"range"}')"
FOUT=$(req POST /admin/fields "$TOKEN" '{"key":"origin_country","label":"원산지","type":"select","options":[{"value":"JP","label":"일본"},{"value":"DE","label":"독일"}]}')
t '필드 만들기 201' '201' "$FOUT"; FID=$(echo "$FOUT" | jq_ data.id)
t '키는 바꿀 수 없음 422' '"fields":["key"]' "$(req PATCH /admin/fields/$FID "$TOKEN" '{"key":"other"}')"
t '필드 이름 바꾸기' '"label":"생산국"' "$(req PATCH /admin/fields/$FID "$TOKEN" '{"label":"생산국"}')"
t '같은 칸 두 번 422' '"code":"duplicate_field"' "$(req PUT /admin/categories/$(id_of import)/fields "$TOKEN" '{"items":[{"field_key":"origin_country","usage":"filter"},{"field_key":"origin_country","usage":"filter"}]}')"
t '수입차에 생산국 칩 배치' '"field_key":"origin_country","usage":"filter","required":false,"chip":true' "$(req PUT /admin/categories/$(id_of import)/fields "$TOKEN" '{"items":[{"field_key":"origin_country","usage":"filter","chip":true},{"field_key":"origin_country","usage":"register","required":true}]}')"
t '편집본 미리보기에 바로 보임' '"key":"origin_country"' "$(req GET /admin/preview/import/schema "$TOKEN")"
n '사용자 화면은 아직 그대로' "$(req GET /categories/import/schema)" 'origin_country'
t '배치된 필드 지우기 막음' '"code":"field_in_use"' "$(req DELETE /admin/fields/$FID "$TOKEN")"
t '앞 칸 없이 세부형식만 → 오류' '"code":"parent_field"' "$(req PUT /admin/categories/$(id_of excavator)/fields "$TOKEN" '{"items":[{"field_key":"truck_subtype","usage":"filter"}]}' >/dev/null; req GET /admin/validate "$TOKEN")"
req PUT /admin/categories/$(id_of excavator)/fields "$TOKEN" '{"items":[]}' >/dev/null

# 순서 · 배포 · 되돌리기
KIDS=$(req GET /admin/categories "$TOKEN" | sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]; $p=null; foreach($d as $c) if($c["code"]==="theme") $p=$c["id"]; $k=[]; foreach($d as $c) if($c["parent_id"]===$p) $k[]=$c["id"]; echo json_encode(array_reverse($k));')
t '빠진 순서 422' '"code":"reorder_mismatch"' "$(req PUT /admin/categories/reorder "$TOKEN" '{"parent_id":'"$(id_of theme)"',"ids":[1]}')"
t '테마관 순서 뒤집기' '204' "$(req PUT /admin/categories/reorder "$TOKEN" '{"parent_id":'"$(id_of theme)"',"ids":'"$KIDS"'}')"
P=$(req POST /admin/releases "$TOKEN" '{"note":"JDM 테마 · 수입차 생산국"}')
t '배포 v2' '"version":2' "$P"
t '같은 내용 다시 배포 막음' '"code":"release_unchanged"' "$(req POST /admin/releases "$TOKEN" '{}')"
t '사용자 화면 v2 반영' '"key":"origin_country"' "$(req GET /categories/import/schema)"
t '테마관 첫 노드 JDM' '"items":[{"code":"jdm"' "$(req GET /categories/theme/schema)"
t 'JDM 검색 필터' 'maker IN [\"toyota\", \"nissan\", \"honda\"]' "$(req GET /categories/jdm/schema)"
V1=$(req GET /admin/releases "$TOKEN" | sed -E 's/^[0-9]+ //' | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]["releases"]; foreach($d as $r) if($r["version"]===1) echo $r["id"];')
t 'v1 로 되돌리기' '"version":1' "$(req POST /admin/releases/$V1/activate "$TOKEN")"
n '되돌리면 사용자 화면도 v1' "$(req GET /categories/import/schema)" 'origin_country'
t '되돌려도 편집본은 그대로' '"key":"origin_country"' "$(req GET /admin/preview/import/schema "$TOKEN")"
t '이미 지금 배포본 409' '"code":"release_current"' "$(req POST /admin/releases/$V1/activate "$TOKEN")"
t '기록 남음' '"action":"release.activate"' "$(req GET /admin/audit "$TOKEN")"
t '작업자 이름 기록' '"actor":"시험"' "$(req GET /admin/audit "$TOKEN")"

echo "통과 $pass · 실패 $fail"
[ "$fail" -eq 0 ]
