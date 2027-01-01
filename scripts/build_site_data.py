"""Compile ONLY the 2026-12-29 baseline, never the current release.

Use --baseline-20261229 with the original read-only archives. Output goes
under .qa/baseline-20261229, separate from all later corrections and additions.
"""
import hashlib, json, os, re, shutil, sys
from pathlib import Path
from collections import Counter
from PIL import Image, ImageDraw, ImageFilter, ImageChops

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT/'.qa'/'baseline-20261229'
BRAIN = Path(os.getenv('HAZEL_BRAIN', './sources/brain'))
SRC = BRAIN / 'scratch'
LAB = Path(os.getenv('HAZEL_LAB', './sources/lab'))
ZIP = Path(os.getenv('HAZEL_ZIP', './sources/Hazel-2026-data.zip'))
ART = Path(os.getenv('HAZEL_ART', './sources/art'))
VIEW = LAB / 'Hazel-Live2D-v3.8.1-VTS/viewer'
def read(path):
    return path.read_text(encoding='utf-8-sig')

def dump(name, data):
    (ROOT/'data'/f'{name}.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')),encoding='utf8')

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def media():
    review = read(PROJECT/'scripts/review.txt').splitlines()
    manifest = json.loads(read(BRAIN/'tieba_images/manifest.json'))
    files = {Path(s).name:int(floor) for floor,paths in manifest.items() for s in paths}
    assert len(files)==len(review)==57 and set(files)=={r.split('|')[0] for r in review}
    audit = ['# 贴吧配图隐私复核','', '逐张按原图审查。裁框为原始像素的左、上、右、下，右下边界不计入。只发布重新编码的图像。源文件改变时编译会停止，须重新复核。','',
             '|原文件|画面|判定|理由与裁框|','|---|---|---|---|']
    public = {}
    for line in review:
        name,sha,desc,reason,*box = line.split('|')
        path = BRAIN/'tieba_images'/name
        assert digest(path)==sha, name
        status = 'EXCLUDED' if box==['X'] else 'KEEP_CROPPED' if box else 'KEEP'
        if status!='EXCLUDED':
            im = Image.open(path).convert('RGB')
            if box:
                im = im.crop(tuple(map(int,box[0].split(','))))
                reason += ' · '+box[0]
            output = path.stem+'.webp'
            im.save(ROOT/'assets/tieba'/output,quality=88,method=5)
            public.setdefault(files[name],[]).append([output,desc])
        audit.append(f'|{name}|{desc}|{status}|{reason}|')
    assert {p.name for p in (ROOT/'assets/tieba').iterdir()}=={x[0] for group in public.values() for x in group}
    (ROOT/'IMAGE_PRIVACY_AUDIT.md').write_text('\n'.join(audit)+'\n',encoding='utf8')
    shutil.copytree(VIEW/'assets/cubism',ROOT/'assets/cubism',dirs_exist_ok=True)
    shutil.copyfile(VIEW/'vendor/live2dcubismcore.min.js',ROOT/'vendor/live2dcubismcore.min.js')
    for name in ('cubismRigEngine','expressions','motions','face-effects'):
        shutil.copyfile(VIEW/f'src/{name}.js',ROOT/f'js/live2d/{name}.js')
    engine=ROOT/'js/live2d/cubismRigEngine.js'
    engine.write_text(read(engine).replace('this._cacheBust = Date.now();', "this._cacheBust = '381';"), encoding='utf8')
    out = ROOT/'assets/outfits'
    bust = Image.open(BRAIN/'hazel_bust_transparent_1x1.png')
    bust.thumbnail((640,640))
    bust.save(out/'bust.webp',quality=92)
    # The tab icon is the separately maintained jelly logo.
    styles = sorted(ART.glob('[0-9][0-9]_*.png'))
    assert [p.name[:2] for p in styles]==[f'{i:02d}' for i in range(1,13)]
    for i,p in enumerate(styles,1):
        if '--data' in sys.argv and (out/f'{i}.webp').exists():
            continue
        im=Image.open(p).convert('RGB')
        # Mask only near-white pixels connected to the outer background.
        mask=ImageChops.darker(ImageChops.darker(*im.split()[:2]),im.split()[2]).point(lambda v: 255 if v>=244 else 0)
        ImageDraw.floodfill(mask,(0,0),128)
        im.putalpha(mask.point(lambda x:0 if x==128 else 255).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.72)))
        im=im.crop(im.getbbox())
        im.thumbnail((1700,1960),Image.LANCZOS)
        dst=out/f'{i}.webp'
        for quality in (94,91,88,85,82):
            im.save(dst,quality=quality,method=5)
            if dst.stat().st_size<=153600: break
        print(p.name,dst.stat().st_size,flush=True)
    return public, [p.stem[3:].replace('煮饭婆','厨娘',1).replace('_',' · ') for p in styles]

def merge():
    # Pin the inspected, read-only portion of the upstream merger, skipping all Markdown writes.
    path=SRC/'build_merged_chronicle_v2.py'
    if digest(path)!='91442782a0e7fb1f2463dfcfb0968b73cceef4960ad843e1d5af4f570c60a836':
        raise ValueError('Recheck the source merger before importing a new revision.')
    module={'__name__':'snapshot'}
    code=read(path).split('    # Assemble Gold')[0]+'    return locals()\n'
    exec(compile(code,'snapshot','exec'),module)
    module.update(SCRATCH=SRC,CODEX_ZIP=ZIP)
    return module,module['main']()

ARCS = {
 '人狼村之谜':[266,268,269,273,274,278], '本所七大不可思议':[48,49,53,57,58,64],
 '女鬼桥 1 & 2':[218,219,241,254], '动物迷城':[120,121,122,167,173],
 '底特律：变人':[191,192,194], '学生时代':[247,249,251], '败犬女主太多了':[109,110,112],
 '第五人格观赛':[82,83,104,119,124,147,170], '飞跃13号房':[88,92,94],
 '星露谷物语':[214,226,229,230], '同步视听合集':[109,110,112,125,126,163,212,215,256,258,265,271,279],
 '277 及跨期联动':[15,38,102,168,182,203,208,209,210,214,228,242,243,267]
}
MILESTONES={1:'放学等我 · 初登场',56:'扫墓后的早场道歉',76:'百日果汁回',104:'古风 DJ 鉴赏',110:'第一次大破心之壁',
 141:'注水日的假 mua',158:'一起过生日',169:'转学日新衣',179:'赛马娘初体验',195:'歌回铺起红地毯',257:'十万粉歌回',
 273:'人狼村的 8 小时 48 分',277:'第一次实际 mua',282:'平安夜 · AI 大富翁告白',283:'圣诞夜与奶绿互关'}
ROUTE=[
 ['初印象','谁说我夹了','BV1ux3n6KEwV'],['初印象','百日回的第一口果汁','BV1MDovBsEAf'],
 ['经典爆梗','太行山到底怎么读','BV16e6iBTEvf'],['经典爆梗','恐怖游戏里的音量','BV127AgzaEcx'],
 ['关系性','女室友开口了','BV1Uopn6PErK'],['关系性','奶绿读语录','BV1MJPTztEio'],
 ['关系性','师徒互关实录','BV1PXSbzPEzs'],['感动成长','十万粉歌回','BV1LwyLzAESC'],
 ['感动成长','平安夜的 2%','BV1B1S8zoEXV'],['感动成长','偶尔贴一贴吧','BV1Gmt76GEbd']]
RULES={
 '满妈':'满妈|妈妈|母亲|她妈','满爸':'满爸|爸爸|父亲|她爸','满弟':'满弟|弟弟','女室友':'室友|舍友|奶龙',
 '女仆女同学':'女同学|女仆','277':'277|二七七','明前奶绿':'明前|奶绿|师傅|师父','留学与校园':'留学|学校|上学|同学|老师|作业|大学|初中|小学|高中|考试|成绩|新加坡|澳洲|上课|校园',
 '饮食与生活':'生活|吃|喝|睡|起床|饭|奶茶|咖啡|零食|香水|饮料|口味|牛奶|水果|习惯|洗澡|衣服|喜欢',
 '丈育读错字':'太行|丈育|读错|念成|念错|不会读|不会写|不认识|发音|拼音|汉字|文盲|错别字',
 '直播名言与大事件':'直播|出道|绿冻|首播|红温|下播|开播|联动|心之壁|生日|歌回|说过|经典|mua|切片|说了|手柄',
 '游戏与爱好':'游戏|玩|动漫|唱歌|歌手|小说|第五人格|电影|推理|漫画|赛马娘'}
def tags(text):
    return [k for k,v in RULES.items() if re.search(v,text,re.I)] or ['其他见闻']

def compile_data(public,styles):
    n,a=merge()
    clips=a['clip_db']
    by_seq=a['clips_by_seq']
    events=[]
    official=[]
    for dt,bv,title,kind,up,views in n['OFFICIAL_UPLOADS_V2']:
        official.append(dict(BV=bv,title=title,author=up,cat='官方投稿',pubdate=dt,views=n['parse_views_num'](views),note=kind,
                             dur_sec=clips.get(bv,{}).get('dur_sec',0),seq=[28] if '028' in title else []))
    for c in clips.values():
        c['seq']=[i for i,group in by_seq.items() if c in group]
        for i in map(int,re.findall('#([0-9]{3})',c.pop('seq_str'))):
            if i not in c['seq']: c['seq'].append(i)
        c['title']=re.sub(r'\\([|$])',r'\1',c['title'])
        if c['cat']=='官方高光投稿': c['cat']='官方投稿'
        if c['cat'].startswith('他台'): c['cat']='他台视角与联动提及'
    for item in official:
        if item['BV'] in clips:
            base=clips[item['BV']]
            base['seq']=sorted(set(base['seq']+item['seq']))
            base['cat']='官方投稿'
            item['seq']=base['seq']
    quiz=[]
    for q in a['quiz_a']:
        r=a['quiz_b_by_id'][q['题号']]
        assert r['options'][r['answerIndex']]==r['correctAnswer'] and r['bvid']==q['引用BV']
        url=q['跳转原址']
        part=int(q['分P'])
        assert int(q['秒'])<int(q['该P秒数']) and url.endswith('t='+q['秒']) and (part==1 or f'?p={part}&' in url)
        seq=q['官方序号或标记']
        quiz.append(dict(id=int(q['题号']),title=r['question'],options=r['options'],answer=r['correctAnswer'],topic=q['话题'],
                         url=url,p=part,time=q['时间点'],seq=int(seq) if seq.isdigit() else None,tags=tags(q['话题']+r['question']+r['correctAnswer'])))
    for r in a['events']:
        i=int(r['序号'])
        title=n['clean_event_title'](r['原题或切片所载标题'])
        summary=r['内容']
        tb=n['TIEBA_INCREMENTAL'].get(i,'')
        subs=[]
        for sub in a['sub_by_seq'][i]:
            p=re.match(r'P(\d+)',sub['取段'])
            subs.append(dict(label=sub['子序号']+' · '+sub['题注']+' · '+sub['取段'],note=sub['说明'],sec=int(sub['秒'] or 0),
                             url=sub['链接']+('?p='+p[1] if p else '')))
        kind='杂谈与日常'
        for key,pat in [('推流测试','开播测试|推流测试'),('特别企划','生日回|新衣|首播|百日果汁|平安夜|苹安夜'),('歌回','歌回|歌切|演唱会'),
                        ('联动','联动|连麦'),('同步视听','同步视听|败犬女主'),('观赛','观赛|纯路人看比赛|具体比赛轮次'),
                        ('游戏','游戏|玩|通关|之谜|动物迷城|本所七大|底特律|飞跃13|星露谷|学生时代|人狼村|女鬼桥|初见|INSIDE|乌合之众')]:
            if re.search(pat,title+summary): kind=key;break
        if i in ARCS['同步视听合集']: kind='同步视听'
        if i in ARCS['第五人格观赛']: kind='观赛'
        bv=r['主BV']
        vm=a['vid_meta'].get(bv,{})
        events.append(dict(id=i,date=r['开播日'],slot=r['题注时段'],title=title,original=r['原题或切片所载标题'],source={'未留档':'仅切片佐证','补档':'民间补档'}.get(r['来源'],'官方'),
              url=r['原址'],BV=bv,sec=int(r['主本秒'] or 0),author=r['发布账号'],views=n['parse_views_num'](vm.get('播放量快照')) or a['official_views'].get(bv,0),
              summary=summary,tieba=tb,kind=kind,subs=subs,clips=sorted([b for b,c in clips.items() if i in c['seq']],key=lambda b:-clips[b]['views']),
              quiz=[q['id'] for q in quiz if q['seq']==i]))
    floors=json.loads(read(SRC/'tieba_verbatim_all.json'))
    authors={r['author'].strip() for r in floors if len(r['author'].strip())>=2}
    trivia=[]
    for f in floors:
        title=f['main_text'].strip()
        for author in sorted(authors,key=len,reverse=True):
            if author in title:
                print('Redaction',f['floor'],author)
                title=title.replace(author,'[匿名]')
        trivia.append(dict(id=f['floor'],title=title,tags=tags(title),images=public.get(f['floor'],[])))
    assert len(trivia)==386
    # The original markdown identifies #6 as an image-only floor omitted by the text export.
    if '第6楼（吧友）**：（纯图楼层）' in read(BRAIN/'hazel_trivia.md') and not any(t['id']==6 for t in trivia):
        trivia.append(dict(id=6,title='',tags=['纯图楼层'],images=public[6]))
        trivia.sort(key=lambda t:t['id'])
    assert sum(len(x['images']) for x in trivia)==47
    original=read(SRC/'bbhzm_og/README.md').split('# 分句')[1].split('# 推理源')[0]
    groups=[]
    for l in original.splitlines():
        if l.startswith('## '):groups.append(dict(name=l[3:],lines=[]))
        elif '<br>' in l:groups[-1]['lines'].append(l.replace('<br>','').strip())
    custom=[s.strip() for s in read(LAB/'bbhzm-video/change.txt').splitlines() if s.strip()]
    assert len(groups)==8 and sum(len(g['lines']) for g in groups)==231
    assert len(events)==286 and len(set(e['date'] for e in events))==249 and sum(len(e['subs']) for e in events)==19
    assert sum(e['sec'] for e in events)==2713086 and len(clips)==724 and len(official)==19
    assert len(quiz)==120 and Counter(q['p'] for q in quiz)=={1:100,2:19,3:1} and len(trivia)==387
    assert sum(clips[b]['dur_sec'] for _,_,b in ROUTE)<=900
    assert all(events[i-1]['clips'] for i in MILESTONES)
    for name,content in [('events',events),('clips',list(clips.values())),('quiz',quiz),('trivia',trivia),('bbhzm',[groups,[dict(name='自制投稿版',lines=custom)]]),
                         ('arcs',ARCS),('meta',dict(styles=styles,milestones=MILESTONES,route=ROUTE,official=official))]:
        dump(name,content)
    print(len(custom),Counter(c['cat'] for c in clips.values()),len([e for e in events if e['clips']]))
if __name__=='__main__':
    if sys.argv[1:] != ['--baseline-20261229']:
        sys.exit('仅用于2026-12-29基线。显式传入--baseline-20261229，输出至.qa/baseline-20261229。')
    for directory in ('data','assets/outfits','assets/tieba','vendor','js/live2d'):
        (ROOT/directory).mkdir(parents=True, exist_ok=True)
    compile_data(*media())

