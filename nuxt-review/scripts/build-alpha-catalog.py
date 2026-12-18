#!/usr/bin/env python3
"""알파 서버 차량 기준표 사본 만들기 (리뷰 차량 고르기용).

알파 사용자 웹의 리뷰 차량 선택(CarReviewModelSearchModal)이 부르는 API를 그대로 받아
nuxt-review/public/alpha-catalog/ 에 둔다. GitHub Pages에서는 알파 API를 직접 부를 수 없어서다(CORS).

  makers.json        제조사(국산·수입) + 제조사별 모델 그룹
  m/<제조사번호>.json  세부모델(그룹별) + 등급 트리(세부모델별) + 연식(세부모델별)

읽기 전용 GET만 쓴다. 받은 원본은 --cache 폴더에 두고 다시 돌리면 거기서 읽는다.
사용: python3 nuxt-review/scripts/build-alpha-catalog.py [--cache /tmp/alpha-cat-raw] [--workers 6]
"""
import argparse
import concurrent.futures as cf
import json
import os
import time
import urllib.request

API = "https://staging.bbmuseum.co.kr/v2/car-categories/cars/catalog"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "alpha-catalog")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default="/tmp/alpha-cat-raw")
    ap.add_argument("--workers", type=int, default=6)
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)

    def get(path):
        fn = os.path.join(a.cache, path.strip("/").replace("/", "_").replace("?", "_").replace("=", "_") + ".json")
        if os.path.exists(fn):
            return json.load(open(fn))
        err = None
        for i in range(3):
            try:
                req = urllib.request.Request(API + path, headers={"Accept": "application/json"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    d = json.load(r)
                json.dump(d, open(fn, "w"), ensure_ascii=False)
                return d
            except Exception as e:  # noqa: BLE001
                err = e
                time.sleep(1 + i)
        raise SystemExit(f"받기 실패 {path}: {err}")

    def arr(d):
        x = d.get("data")
        return x if isinstance(x, list) else ([x] if x else [])

    makers = arr(get("/makers?country_type=domestic")) + arr(get("/makers?country_type=import"))
    with cf.ThreadPoolExecutor(a.workers) as ex:
        groups = dict(zip([m["id"] for m in makers], ex.map(lambda m: arr(get(f"/group/{m['id']}")), makers)))
        all_groups = [g for gs in groups.values() for g in gs]
        models = dict(zip([g["id"] for g in all_groups], ex.map(lambda g: arr(get(f"/model/{g['id']}")), all_groups)))
        all_models = [m for ms in models.values() for m in ms]
        levels = dict(zip([m["id"] for m in all_models], ex.map(lambda m: arr(get(f"/model/{m['id']}/level-tree")), all_models)))
        years = dict(zip([m["id"] for m in all_models], ex.map(lambda m: arr(get(f"/years?model_id={m['id']}")), all_models)))

    num = lambda v: int(v) if v not in (None, "") else None  # noqa: E731
    os.makedirs(os.path.join(OUT, "m"), exist_ok=True)
    mk = [
        {"id": num(m["id"]), "name": m["name"], "name_en": m.get("name_en"), "logo": m.get("logo"),
         "country": m.get("country"), "rank": m.get("rank")}
        for m in makers
    ]
    gr = {
        str(num(mid)): [{"id": num(g["id"]), "name": g["name"], "name_en": g.get("name_en"), "rank": g.get("rank")} for g in gs]
        for mid, gs in groups.items()
    }
    json.dump({"source": API, "fetched": time.strftime("%Y-%m-%d"), "makers": mk, "groups": gr},
              open(os.path.join(OUT, "makers.json"), "w"), ensure_ascii=False, separators=(",", ":"))

    n_files = 0
    for m in makers:
        out = {"models": {}, "levels": {}, "years": {}}
        for g in groups[m["id"]]:
            ms = models.get(g["id"], [])
            out["models"][str(num(g["id"]))] = [
                {"id": num(x["id"]), "name": x["name"], "generation": x.get("generation"), "code": x.get("code"),
                 "rel_year": x.get("rel_year"), "image_url": x.get("image_url")}
                for x in ms
            ]
            for x in ms:
                mid = str(num(x["id"]))
                out["levels"][mid] = [
                    {"name": f.get("name"), "fuel": f.get("fuel"), "drive": f.get("drive"),
                     "levels": [{"id": num(lv["id"]), "name": lv["name"],
                                 "classes": [{"id": num(c["id"]), "name": c["name"]} for c in lv.get("classes") or []]}
                                for lv in f.get("levels") or []]}
                    for f in levels.get(x["id"], [])
                ]
                out["years"][mid] = sorted({int(y["year"]) for y in years.get(x["id"], []) if str(y.get("year", "")).isdigit()}, reverse=True)
        json.dump(out, open(os.path.join(OUT, "m", f"{num(m['id'])}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
        n_files += 1
    print(f"제조사 {len(makers)} · 모델 그룹 {sum(len(v) for v in groups.values())} · 세부모델 {sum(len(v) for v in models.values())} · 파일 {n_files + 1}")


if __name__ == "__main__":
    main()
