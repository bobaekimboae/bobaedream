import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote

USE = {
    'shortform-kit/SKILLS-INDEX.md': '영상 만들기 전 먼저 여는 표: 기준 영상·스킬 13개·규칙 파일',
    'shortform-kit/README.md': '숏폼 키트 운영 규칙(버전 번호·폴더 구조)',
    'shortform-kit/CHANGELOG.md': '유일한 버전 기록(규칙·기법·영상 변경)',
    'shortform-kit/LESSONS.md': '실패 교훈(다시 하지 않을 것)',
    'shortform-kit/ROADMAP.md': '앞으로 할 일 순서',
    'shortform-kit/TOOLS.md': '쓰는 도구·라이선스',
    'shortform-kit/catalog/CATALOG.md': '편집 유형·구성·기법·옵션 표시·자산 전체 사전(자동 생성)',
    'shortform-kit/catalog/techniques.json': '카탈로그 원본 데이터 — 여기를 고치면 CATALOG.md·시트·노션 사본이 바뀜',
    'shortform-kit/catalog/build.py': '카탈로그 검사·CATALOG.md 생성',
    'shortform-kit/catalog/export_attr_table.py': '편집 유형·방법·T01~T08·옵션 표시 열 속성 표(시트·노션 공용)',
    'shortform-kit/catalog/export_doc_index.py': '이 문서 목록 만들기',
    'public/shortform-kit/index.html': '숏폼 편집 매뉴얼 화면(깃허브 페이지)',
    'docs/shortform/g350-v1-agent-handoff.md': 'G350 버전 1 — 에이전트 공용 기준 문서',
    'docs/shortform/as24-nl-be-edit-manual-v4.md': 'AS24 네덜란드·벨기에 편집 매뉴얼(최신)',
    'docs/shortform/as24-edit-skeleton-v3.md': '벨기에 편집 뼈대 교본',
    'scripts/shortform/be_locked_rules.json': '벨기에판 화면·소리 값의 단일 기준(사용자 확정)',
    'scripts/shortform/edition_lock.json': '편집 유형별 렌더러·필수/금지 기법',
    'scripts/shortform/video_listing/feature_edit_rules.json': '영상 옵션 기능 편집 T01~T08 값',
    'scripts/shortform/photo_listing/option_visual_rules.json': '옵션 표시(시트 아이콘·휠 인치 등) 규칙',
    'scripts/shortform/photo_listing/part_zoom_rules.json': '사진판 부위 당기기 규칙',
    'scripts/shortform/photo_listing/card_routine_rules.json': '카드 컷 루틴 규칙',
    'scripts/shortform/as24_edit_rules.json': 'AS24 칩 배치 규칙',
    'scripts/shortform/edit_skills/library_v2.json': 'AS24 관찰 스킬 53개(원본 쇼츠 링크 포함)',
    'scripts/shortform/video_listing/g350_v8_render.py': 'ED-SIMPLE 렌더러(G350 버전 1)',
    'scripts/shortform/video_listing/g350_v5_lib.py': '렌더러 공용 부품(붓칠 칩·3D 숫자)',
    'scripts/shortform/video_listing/g350_reproduce.sh': 'G350 재현 절차(단계별 시간 기록)',
    'scripts/shortform/video_listing/g350_track.py': '부위 따라가기(OpenCV CSRT)',
    'scripts/shortform/video_listing/feature_edit_planner.py': '옵션 기법 T01~T08 자동 계획',
    'scripts/shortform/photo_listing/common.py': 'ED-PHOTO 렌더러',
    'scripts/shortform/check_be.py': '렌더 후 벨기에 규칙 검사',
    'scripts/shortform/edit_gate.py': '렌더 전후 관문 검사(판·기법·싱크·안전영역·번호판)',
    'scripts/shortform/sfx_opensource/earshot_check.sh': '효과음 earshot 점검',
    'scripts/shortform/sfx_opensource/fetch_openverse.py': 'Openverse CC0 효과음 후보 받기',
    'public/assets/shortform/sfx/README.md': '효과음 출처·라이선스·earshot 점수',
    'public/assets/shortform/sfx/opensource/manifest.json': '오픈소스 효과음 29개 목록',
}


ROOT = Path(__file__).resolve().parents[2]
HEADER = ['구분','파일','제목','무엇에 쓰나','줄 수','마지막 커밋','깃허브 링크','배포 링크']
def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT).decode('utf8')

def group(f):
    if '/references/' in f or '/node_modules/' in f:
        return
    if f.startswith('shortform-kit/skills/') and f.endswith('SKILL.md'):
        return '② 스킬'
    if f.startswith(('shortform-kit/', 'docs/shortform/', 'nuxt-shootkit/')) and f.endswith('.md') or f=='docs/58-shoot-flow-spec.md':
        return '① 운영 문서'
    if f.startswith(('scripts/shortform/', 'docs/shortform/', 'shortform-kit/catalog/')) and f.endswith('.json') and re.search('rule|lock|library|stats|techniques',f) or f=='nuxt-shootkit/data/shoot-items-kit.json':
        return '⑤ 규칙·자료'
    if f.startswith(('scripts/shortform/', 'shortform-kit/catalog/')) and f.endswith(('.py','.sh','.mjs')):
        return '⑥ 렌더·검사 코드'
    if f in ('public/assets/shortform/sfx/README.md','public/assets/shortform/sfx/opensource/manifest.json'):
        return '⑦ 자산'
    if f=='public/shortform-kit/index.html' or re.fullmatch('public/shortform-samples/[^/]+/index.html',f):
        return '⑧ 배포 샘플 페이지'

def build(sha, old):
    if old[0]!=HEADER:
        raise ValueError('열 변경 확인 필요')
    prior={r[1]:r+['']*8 for r in old[1:] if len(r)>1}
    rows=[]
    for f in git('ls-tree','-rz','--name-only',sha).split('\0'):
        cat=group(f)
        if not cat:
            continue
        s=git('show',sha+':'+f)
        prev=prior.get(f,['']*8)
        m=re.search(r'^# (.+)|<title>([^<]+)|^description:\s*(.+)',s,re.M)
        title=next(filter(None,m.groups())).strip('" ')[:160] if m else prev[2] or Path(f).stem
        purpose=prev[3] or USE.get(f,'') or title
        if f=='shortform-kit/SKILLS-INDEX.md':
            purpose='기존 스킬 색인 · 현재 호출 경로는 main의 skills 폴더 확인'
        url='https://github.com/bobaekimboae/bobaedream/blob/main/'+quote(f)
        page=prev[7] or ('https://bobaekimboae.github.io/bobaedream/'+quote(f[7:-10]) if cat.startswith('⑧') else '')
        rows.append([prev[0] or cat,f,title,purpose,str(len(s.splitlines())),git('log','-1','--format=%h %cs',sha,'--',f).strip(),url,page])
    if not any(r[1]=='docs/shortform/listing-reel-pipeline-agents.md' for r in rows):
        raise ValueError('기준 문서 없음')
    return [HEADER]+sorted(rows)

def batch(rows,n):
    return {'requests':[{'updateCells':{'range':dict(sheetId=521857380,startRowIndex=0,endRowIndex=max(n,len(rows)),startColumnIndex=0,endColumnIndex=8),'fields':'userEnteredValue','rows':[{'values':[{'userEnteredValue':{'stringValue':v}} for v in r]} for r in rows]}}]}

def main():
    a=argparse.ArgumentParser(description='origin/main 문서 목록. --previous 기존 A:H JSON, --batch Sheets batchUpdate 본문 출력')
    a.add_argument('--previous',type=Path)
    a.add_argument('--batch',action='store_true')
    o=a.parse_args()
    if o.batch and not o.previous:
        a.error('기존 시트 필요')
    old=json.loads(o.previous.read_text(encoding='utf-8-sig')) if o.previous else [HEADER]
    if git('rev-parse','--is-shallow-repository').strip()!='false':
        raise ValueError('전체 이력 필요')
    git('fetch','origin','refs/heads/main:refs/remotes/origin/main')
    sha=git('rev-parse','refs/remotes/origin/main').strip()
    print(sha,file=sys.stderr)
    rows=build(sha,old)
    sys.stdout.reconfigure(encoding='utf8')
    json.dump(batch(rows,len(old)) if o.batch else rows,sys.stdout,ensure_ascii=False)

if __name__=='__main__':
    main()
