# 복사용 · 로컬 설치 담당자

삼성·씽크북에서 아래 순서로 설치하고 경로, 버전, 커밋, 실행 결과, 실패와 미실행을 구분해 회신해 주세요. 원본과 기존 환경은 보존합니다. 실패한 단계는 중단합니다.

1. Get-PSDrive D로 여유를 확인합니다. D:\Codex\Projects에 별도 사본을 둡니다. Node 24.22.1·pnpm 10.33.0은 공용 기준 후보입니다. 저장소 지정값과 충돌하면 보고합니다. 없으면 공식 배포본을 D에 설치하고 현재 셸에서만 선택합니다. node -v와 pnpm -v 확인 후 nuxt-shootkit에서 pnpm install --frozen-lockfile --store-dir D:\.pnpm-store 및 pnpm typecheck를 실행합니다.
2. 승인된 기존 FFmpeg 경로와 버전을 확인합니다. 9 계열 기본 교체, HyperFrames 전환, 번호판 설정 변경, 게시·배포는 하지 않습니다. 허가된 공개 시험 URL과 한국어 WAV 사본 경로는 환경변수로 전달합니다. 아래는 독립 시험용 PowerShell 예시입니다. 저장소 고정판과 라이선스를 먼저 확인합니다.

```powershell
$env:HF_HOME='D:\Codex\Cache\hf'
$env:TORCH_HOME='D:\Codex\Cache\torch'
$env:UV_CACHE_DIR='D:\Codex\Cache\uv'
$env:UV_PYTHON_INSTALL_DIR='D:\Codex\Tools\uv-python'
$env:XDG_CACHE_HOME='D:\Codex\Cache\shortform'
$env:TEMP=$env:TMP='D:\Codex\tmp'
$qa='D:\Codex\Projects\shortform-local-qa'
New-Item -ItemType Directory -Force $qa,$env:TEMP | Out-Null
Set-Location $qa
uv venv --python 3.11 .venv
$py='.\.venv\Scripts\python.exe'
uv pip install --python $py yt-dlp huggingface-hub
& $py -m yt_dlp --version
& $py -m yt_dlp --simulate --no-playlist --print duration $env:AUTHORIZED_SAMPLE_URL
uv pip freeze --python $py > tools.lock.txt
foreach ($id in 'google/owlv2-base-patch16-ensemble','google/siglip2-base-patch16-224','mobiuslabsgmbh/faster-whisper-large-v3-turbo') {
  & $py -c "import sys,huggingface_hub as h; n=sys.argv[1]; r=h.model_info(n).sha; h.snapshot_download(n,revision=r); print(n,r)" $id
}
uv venv --python 3.11 .wx
uv pip install --python .wx\Scripts\python.exe whisperx
uv pip freeze --python .wx\Scripts\python.exe > whisperx.lock.txt
.\.wx\Scripts\whisperx.exe $env:SAMPLE_WAV --language ko --model small --device cpu --compute_type int8 --output_format json --output_dir .\result
```

3. scripts/shortform/models/vittrack_2023sep.onnx와 nuxt-review/public/models/lpd-yunet-2023mar-int8.onnx는 Git 원본과 해시를 대조합니다. 포인터만 있으면 미설치입니다. 모델 revision을 기록하고 기존 제작 환경에서 오프라인 사진 탐지·전사를 시험합니다.
4. WhisperX 첫 실행에서 한국어 정렬 모델까지 받은 뒤 오프라인 재실행합니다. 동일 WAV의 기존 자막과 단어 시작·끝 차이, 누락, 역전, 시간을 비교합니다. 기본 전환하지 않습니다. 비밀값과 원본 로그는 공유하지 않습니다.

## 문서 담당자

전체 Git 이력이 있는 저장소에서 python shortform-kit/catalog/export_doc_index.py로 main 목록을 만듭니다. 문서·규칙·스킬·제작 코드·샘플 색인을 포함하고 이전 스킬 이력은 제외합니다.
GOOGLE_ACCESS_TOKEN은 환경변수로만 전달합니다. python shortform-kit/catalog/sync_doc_index.py로 건수를 확인한 뒤 --apply를 붙입니다. 지정 탭 A:H는 생성 전용입니다. 기존 경로의 용도와 배포 링크를 유지하고 사라진 행을 정리합니다. 공동 편집 중에는 실행하지 않습니다. 병합 후 재실행합니다. 예약 실행은 별도입니다.
