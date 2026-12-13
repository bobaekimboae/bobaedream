"""읽기 기본. --apply로 지정된 문서 목록만 갱신. GOOGLE_ACCESS_TOKEN 환경변수 필요."""
import argparse
import json
import os
from urllib.parse import quote
from urllib.request import Request, urlopen

import export_doc_index as index

BASE = 'https://sheets.googleapis.com/v4/spreadsheets/1Puhko4cgmSWMHMELaS1pB4HMj33_6V1iT8t5E4rKCt8'
TAB = '01_문서_목록'


def call(path, body=None):
    headers = {'Authorization': 'Bearer ' + os.environ['GOOGLE_ACCESS_TOKEN'],
               'Content-Type': 'application/json'}
    data = None if body is None else json.dumps(body).encode()
    with urlopen(Request(BASE + path, data, headers), timeout=60) as response:
        return json.load(response)


def read():
    return call('/values/' + quote(TAB + '!A:H'))['values']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    old = read()
    index.git('fetch', 'origin', 'refs/heads/main:refs/remotes/origin/main')
    if index.git('rev-parse', '--is-shallow-repository').strip() != 'false':
        raise ValueError('전체 이력 필요')
    sha = index.git('rev-parse', 'origin/main').strip()
    rows = index.build(sha, old)
    expected = [r if r[-1] else r[:-1] for r in rows]
    print(sha, len(old)-1, '->', len(rows)-1)
    if not args.apply or old == expected:
        return
    tabs = call('?fields=sheets(properties(sheetId,title))')['sheets']
    if not any(t['properties'] == dict(sheetId=521857380, title=TAB) for t in tabs):
        raise ValueError('대상 탭 변경')
    if read() != old or index.git('ls-remote','origin','refs/heads/main').split()[0] != sha:
        raise ValueError('변경 감지. 다시 실행')
    call(':batchUpdate', index.batch(rows, len(old)))
    if read() != expected:
        raise RuntimeError('저장 결과 불일치')


if __name__ == '__main__':
    main()
