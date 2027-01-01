"""Read-only snapshot and relationship checks. Run with Python 3.8+."""
from pathlib import Path
import json, re, sys, csv, io, zipfile
from collections import Counter
from urllib.parse import urlparse, parse_qs

ROOT=Path(__file__).resolve().parents[1]
def load(name):
    return json.loads((ROOT/'data'/f'{name}.json').read_text('utf8'))

# Only live dates, never the upload date. A single day can have multiple streams.
DATE = re.compile(r'(?<!\d)(20\d{2})(?:[年./-](\d{1,2})[月./-](\d{1,2})|(\d{2})(\d{2}))(?!\d)')
FAN = re.compile(r'(?<![a-z])(?:mod|dlc|mmd)(?![a-z])|3D\s*模型|AI\s*(?:灰泽满|翻唱|歌声|满神)|手书|同人游戏|虚构联动|【LDTV】', re.I)
# These are discussions of DLC during streams. The maid outfit title and
# description disagree, so pin that one specific exception to its reviewed event.
TALK = {'BV18HgN6fEkm': [163], 'BV1cD2PzmE21': []}

def check_links(events, clips):
    index = {e['id']: e for e in events}
    by_bv = {x['BV']: x for x in clips}
    reviews = json.loads((ROOT/'scripts/clip_review.json').read_text('utf8'))
    assert len(reviews) >= 352
    for bv, wanted in reviews.items():
        x = by_bv[bv]
        assert all(x[k] == value for k, value in wanted.items()), (bv, wanted, x)
    for x in clips:
        bv, ids, title = x['BV'], x['seq'], x['title']
        assert len(ids) == len(set(ids)) and all(i in index for i in ids), bv
        if bv=='BV1Te2pzGEuF':
            assert ids==[284] and x['cat']=='直播名场面与杂谈', bv
        elif FAN.search(title) and bv not in TALK:
            assert not ids and x['cat'] == '热门二创与合集', (bv, '二创分类或场次待核', title)
        if bv in TALK:
            assert ids == TALK[bv], (bv, 'DLC讨论场次')
        if not ids:
            continue
        for match in DATE.finditer(title):
            year, m, d, mm, dd = match.groups()
            date = f'{year}-{int(m or mm):02}-{int(d or dd):02}'
            if (bv, date, ids) == ('BV1Pi2FzrERf', '2026-11-27', [250]):
                continue
            if date == '2027-01-01' and ids == [290] and index[290]['date'] == '2026-12-31':
                continue
            assert any(index[i]['date'] == date for i in ids), (bv, '标题日期冲突', date, ids)
    for event in events:
        assert len(set(event['clips'])) == len(event['clips']), event['id']

def check():
    events,clips,quiz,floors,books,arcs,meta=map(load,'events clips quiz trivia bbhzm arcs meta'.split())
    assert [e['id'] for e in events]==list(range(1,291))
    assert len(set(e['date'] for e in events))==252
    assert Counter(e['source'] for e in events)=={'官方':261,'民间补档':27,'仅切片佐证':2}
    assert sum(e['sec'] for e in events)==2765493
    assert max(events,key=lambda e:e['sec'])['sec']==31707
    assert sum(len(e['subs']) for e in events)==19
    assert all(not e['url'] or e['BV'] in e['url'] for e in events)
    assert all(ids and all(1<=i<=290 for i in ids) for ids in arcs.values())
    check_links(events, clips)
    core={c['BV']:c for c in clips}
    extra={c['BV'] for c in meta['official']}
    assert len(core)==len(clips)==1076 and len(extra)==19 and len(core.keys() & extra)==13
    assert all(re.fullmatch(r'BV[a-zA-Z0-9]{10}',bv) for bv in core.keys() | extra)
    assert {(e['id'],bv) for e in events for bv in e['clips']}=={(i,c['BV']) for c in clips for i in c['seq']}
    assert sum(core[x[2]]['dur_sec'] for x in meta['route'])==843
    assert [q['id'] for q in quiz]==list(range(1,121))
    assert Counter(q['p'] for q in quiz)=={1:100,2:19,3:1}
    for q in quiz:
        params=parse_qs(urlparse(q['url']).query)
        assert q['options'].count(q['answer'])==1 and len(q['options'])==4
        assert int(params.get('p',[1])[0])==q['p']
        hh,mm,ss=map(int,q['time'].split(':'))
        assert int(params['t'][0])==hh*3600+mm*60+ss
        if q['seq']:
            e=events[q['seq']-1]
            assert q['id'] in e['quiz'] and e['BV'] in q['url']
    assert [q['id'] for q in quiz if not q['seq']]==[51,52,55]
    assert len(books[0])==8 and [sum(len(x['lines']) for x in v) for v in books]==[231,122]
    assert len(floors)==len({f['id'] for f in floors})==388
    assert not any(set(f)&{'author','meta','sub_raw','full_raw'} for f in floors)
    assert len(meta['styles'])==12
    assert all(s.startswith('厨娘 · ') for s in meta['styles'][9:12])
    assert {p.name for p in (ROOT/'assets/outfits').glob('[0-9]*.webp')}=={f'{i}.webp' for i in range(1,13)}
    rows=(ROOT/'IMAGE_PRIVACY_AUDIT.md').read_text('utf8').splitlines()
    verdicts={r.split('|')[1]:r.split('|')[3] for r in rows if r.startswith('|f')}
    assert len(verdicts)==57 and Counter(verdicts.values())=={'KEEP':38,'KEEP_CROPPED':9,'EXCLUDED':10}
    allowed={f.replace('.jpg','.webp') for f,v in verdicts.items() if v!='EXCLUDED'}
    assert allowed=={p.name for p in (ROOT/'assets/tieba').iterdir()}=={i[0] for r in floors for i in r['images']}
    for p in list((ROOT/'data').glob('*.json'))+list((ROOT/'js').rglob('*.js'))+[ROOT/'index.html']:
        assert not re.search(r'file:///|[A-Za-z]:[\\/]Users[\\/]|/api/stage|new EventSource',p.read_text('utf8')),p
    print('PASS: 290 / 252 days / 768:11:33 / 19 subsegments / 1076 + 19 (13 shared) / 120 / 231 + 122 / 47 images')
    if '--sources' in sys.argv:
        from build_site_data import ZIP, SRC, LAB, read
        with zipfile.ZipFile(ZIP) as z:
            source=list(csv.DictReader(io.StringIO(z.read('04-quiz.csv').decode('utf-8-sig'))))
        originals=json.loads(read(SRC/'hazel_quiz_120.json'))
        for q in quiz:
            r=next(r for r in source if int(r['题号'])==q['id'])
            o=next(r for r in originals if int(r['id'])==q['id'])
            assert q['url']==r['跳转原址'] and q['title']==o['question']
            assert q['options']==o['options'] and q['answer']==o['correctAnswer']
        og=read(SRC/'bbhzm_og/README.md').split('# 分句')[1].split('# 推理源')[0]
        lines=[l.strip() for l in og.splitlines() if l.strip().endswith('<br>')]
        assert [l+'<br>' for g in books[0] for l in g['lines']]==lines
        assert books[1][0]['lines']==[l.strip() for l in read(LAB/'bbhzm-video/change.txt').splitlines() if l.strip()]
        print('PASS: all original questions, choices, answers, timestamps and both literary versions')
if __name__=='__main__':
    check()

