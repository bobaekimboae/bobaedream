# 「전체 게시판」 창 대조 도구

텐센트 비디오 「全部频道」 실측(docs/community-board-panel-tencent-measure.md)과 우리 화면을 같은 방법으로 재는 스크립트.

1. `cd nuxt-community && NUXT_APP_BASE_URL=/nuxt-community/ pnpm generate`
2. 한 폴더에 `nuxt-community`(= .output/public) · `community`(= public/community) · `assets`(= public/assets)를 두고 4813 포트로 띄운다.
3. `node panel-shot.cjs 384` → 우리 화면 캡처와 요소 위치(ours_normal_384.png 등)
4. `python3 ink.py ours_normal_384.png <원본 캡처.png>` → 글자·아이콘 잉크 위치 대조(원본은 상태 표시줄 121px 포함 1080×2400)
5. `node panel-check.cjs` → 폭 360·384·393·412에서 열기·닫기 시간, 추가·빼기·끌기·길게 누르기, 콘솔 오류
6. 원본 녹화 분석: `frames.py` · `crop.py`(ffmpeg 필요, 프레임 시각과 화면 일부를 읽는다)
