import {graph,bindGraph} from './graph.js'
import {lexGroups} from '../lexicon.js'
import {songTypes} from '../songs.js'
import {contribute} from '../community.js'
import {wall} from '../achievements.js'
import {relations} from '../relations.js'
import {moments} from '../moments.js'
import {topics} from '../topics.js'
import {storyText} from '../stories.js'
import {storyRow} from './stories.js'
import {personText} from '../people.js'
import {directory} from './people.js'
import {yearView} from './year.js'
import {compact} from '../typography.js'
import {db,get,event,clip} from '../data.js'
import {state,item,done} from '../store.js'
import {heading,h,$,link,bv,icon,select,pager,go,hours,img} from '../ui.js'
import {card,arcs,progress} from '../cards.js'
import {heatmap} from '../charts.js'
let filters={},page=1,route=''
export const tabs=(list,now)=>`<div class="tabs">${list.map(([k,v])=>`<a href="#${k}" class="${k===now?'active':''}">${v}</a>`).join('')}</div>`
const eventTabs=()=>tabs([['events','全部场次'],['arcs','连载专题'],['year','年度回忆录']],route)
const triviaTabs=()=>tabs([['trivia','百科'],['stories','经典梗百科'],['people','人物档案'],['lexicon','满语词典'],['photos','实证图库'],['books','宝宝文学']],route)
const musicTabs=()=>tabs([['clips','切片库'],['songs','满歌单']],route)
const categoryChips=groups=>`<div class="tags categories">${['',...groups].map(g=>`<button class="chip" data-category="${h(g)}" aria-pressed="${g===(filters.group||'')}">${g||'全部'}</button>`).join('')}</div>`
const peak=x=>Math.max(0,...x.steps.flatMap(s=>(s.videos||[]).map(([bv])=>clip(bv).views)))
const sorted=values=>[...new Set(values)].sort((a,b)=>values.filter(x=>x===b).length-values.filter(x=>x===a).length)
const status=['全部状态',['star','已收藏'],['pin','待补档']]
const timing=['全部时间点',['all','可按时间回看'],['quiz','录播空降'],['clip','民间长切空降'],['estimate','贴吧估时']]
function controls(spec,placeholder){
 return `<div id="filters" class="row"><input data-filter="q" type="search" maxlength="80" value="${h(filters.q)}" placeholder="${placeholder}">${Object.entries(spec).map(([k,[label,...opts]])=>select(k,label,opts,filters[k])).join('')}<button data-reset>重置</button></div><div id="list"></div>`
}
export function catalog(name,arg,same=false){
 route=name
 if(!same){filters={};page=1}
 if(name==='year')return yearView(eventTabs())
 if(!same&&name==='events'&&/^([1-9]|1[0-2])$/.test(arg))filters.month=arg
 const events=heading('直播编年史',db.events.length+'条记录 · '+db.events.flatMap(e=>e.subs).length+'个同场子段 · 北京时间',4)+eventTabs()
 const trivia=heading('冷知识百科','贴吧原话保留楼号，隐去发帖人。Quiz 可回看对应片段。',2)+triviaTabs()
 let body=''
 if(name==='people')body=heading('人物关系档案','按称呼找人，从一段往事听起。',7)+triviaTabs()+categoryChips(new Set(db.people.map(p=>p.group)))+controls({mode:['图谱视图','列表目录']},'搜名字、别称或故事里的细节')
 if(name==='stories')body=heading('经典梗百科','看名场面，查原帖，顺着时间线读后续。',4)+triviaTabs()+categoryChips(['丈育口误','名场面爆梗','情绪与拉扯','游戏与联动','歌回与成长','线下与二创'])+controls({sort:['时间从旧到新','时间从新到旧','关联视频最高播放量']},'搜梗名、别称或故事里的细节')
 if(name==='lexicon')body=heading('满语词典',db.lexicon.length+'张翻翻卡 · 点卡片或按Enter看释义',3)+triviaTabs()+categoryChips(lexGroups)+'<div class="row"><button data-all-flips="1">全部翻面</button><button data-all-flips="0">全部盖上</button></div>'+controls({status},'搜读音、词语或释义')
 if(name==='songs')body=heading('满歌单',db.songs.length+'条索引 · 同曲不同版本、分P和整场分列，播放量按整稿快照',8)+musicTabs()+categoryChips(songTypes)+controls({sort:['时间从新到旧','时间从旧到新','播放量从高到低','播放量从低到高'],status},'搜曲名、已注明的歌手或BV')
 if(name==='events')body=events+'<button class="primary" data-lottery>今晚看哪场？</button>'+heatmap()+controls({
 month:['全部月份',...Array.from({length:12},(_,i)=>[String(i+1),i+1+' 月'])],
 source:['所有来源','官方','民间补档','仅切片佐证'],kind:['全部类型',...sorted(db.events.map(x=>x.kind))],
  quiz:['Quiz 空降',['yes','有题目'],['no','无题目']],timing:timing.filter(v=>v[0]!=='clip'),tieba:['贴吧考据',['yes','有考据'],['no','无考据']],
 status:[...status,['seen','已看完']],sort:['时间从新到旧','时间从旧到新','时长从长到短','时长从短到长']},'标题、摘要或编号')
 if(name==='arcs')body=events+arcs()
 if(name==='arc'){
  const [title,ids]=Object.entries(db.arcs)[arg]||[]
  if(!ids)return '<a href="#arcs">返回专题</a>'
  body=heading(title,ids.length+' 场 · 主本合计 '+hours(ids.map(event))+' 小时 · 已看 '+done(ids)+' 场',5)+'<a href="#arcs">← 全部专题</a>'+progress(done(ids),ids.length)+ids.map(i=>card(event(i))).join('')
 }
 if(name==='day'){
  const a=db.events.filter(x=>x.date===arg)
  body=heading(arg,a.length+' 场 · '+hours(a)+' 小时',4)+'<a href="#events">← 全年热力图</a>'+a.map(x=>card(x,true)).join('')
 }
 if(name==='clips')body=heading('切片与二创',`${db.clips.length} 个核心 BV · ${db.meta.official.length} 部官方投稿中有 ${db.meta.official.filter(o=>db.clips.some(c=>c.BV===o.BV)).length} 部与切片库重合`,9)+musicTabs()+controls({
 cat:[`核心库 · ${db.clips.length}`,...sorted(db.clips.map(x=>x.cat)).map(k=>[k,k+' · '+(k==='官方投稿'?db.meta.official.length:db.clips.filter(x=>x.cat===k).length)])],
 author:['全部 UP 主',...sorted(db.videos.map(x=>x.author))],sort:['播放量从高到低','播放量从低到高','投稿从新到旧','投稿从旧到新'],status
 },'搜切片、UP 主或 BV')
 if(name==='trivia')body=trivia+controls({origin:['全部来源','贴吧','Quiz'],timing,topic:['全部主题',...sorted([...db.trivia,...db.quiz].flatMap(x=>x.tags))],images:['全部配图','仅看有图'],status},'关键词或 #楼号')
 if(name==='photos'){
  body=trivia+`<p class="minor">共收录${db.gallery.length}张去重实证图。点击图片放大，点击图注查看对应楼层。</p><div class="gallery">${db.gallery.map((x,i)=>`<figure><button data-gallery="${i}">${img(x.src,x.alt)}</button><figcaption>${go('t'+x.alt.match(/#(\d+)/)[1],x.alt)}</figcaption></figure>`).join('')}</div>`
 }
 if(name==='books'){
  const v=arg==='1'?1:0
  body=trivia+tabs([['books','月ノneet · 原版 231 句'],['books/1','自制投稿 · 122 句']],v?'books/1':'books')+
   `<p class="row">${v?link(bv('BV1hVSNzkESG'),'自制投稿视频'):'<span>v20261222</span>'+link(bv('BV14KDtBSE2b'),'原视频一')+link(bv('BV1LPUkznEbz'),'原视频二')}<span>点击句子查看关联素材，标有「待考据」的句子可按关键词查找</span></p>`+
   controls({...(v?{}:{group:['全部篇章',...db.bbhzm[0].map(x=>x.name)]}),related:['全部素材状态',['yes','有关联素材'],['play','可直接观看'],['cuts','有切片可看'],['no','待考据']],timing},'在本版本中搜索')
 }
 if(name==='review')body=heading('题库总览','答案高亮显示 · 点击时间点回看原片',12)+'<a href="#quiz">← 回到考场</a>'+controls({},'搜索题目或答案')
 if(name==='mine'){
  const n=done(db.events.map(e=>e.id))
  body=heading('我的手账本','已看 '+n+' / '+db.events.length+'场 · 数据只保存在当前浏览器',6)+progress(n,db.events.length)+wall()+
   `<div class="row"><button data-export>导出全部手账</button><button data-import>导入恢复</button><input id="file" type="file" accept=".json" hidden><button data-share class="primary">分享片单 (${Object.values(state.items).filter(v=>v.selected).length})</button></div>
   <details class="paper"><summary>各连载补档进度</summary>${arcs()}</details>`+
   tabs([['mine','全部记录'],['mine/star','收藏夹'],['mine/pin','待补档'],['mine/seen','已看完'],['mine/note','笔记'],['mine/selected','分享片单']],'mine'+(arg?'/'+arg:''))+controls({},'查找标题、笔记和标签')
 }
 if(name==='item'){
  const x=get(arg)
  if(!x)return '<a href="#home">条目不存在，回到首页</a>'
  if('gp'.includes(x.key[0]))return card(x,true)+(arg[0]==='p'?contribute(x):'')
  const [dest,title]=({l:['lexicon','满语词典'],s:['songs','满歌单'],e:['events','直播编年'],t:['trivia','冷知识百科'],c:['clips','切片库'],q:['review','题库'],b:['books'+(x.v?'/1':''),'宝宝文学']})[arg[0]]
  const month=x.key[0]==='e'?Number(x.date.slice(5,7)):0
  body=`<div class="row between"><a href="#${dest}">← ${title}</a>${month?`<a href="#year/${month}">读${month}月回忆录 ${icon('book')}</a>`:''}</div>`+card(x,true)+('et'.includes(arg[0])?contribute(x):'')
 }
 if(name==='share'){
  const a=[...new Set(arg.split(','))].map(get).filter(x=>x&&'ecs'.includes(x.key[0]))
  body=heading('绿冻的精选片单',a.length+' 条推荐 · 你的收藏与笔记独立保存',7)+a.map(x=>card(x)).join('')
 }
 return body
}
export function list(arg){
 if(!$('#list'))return
 const f=filters,q=(f.q||'').trim(),mine=route==='mine'
 const query=compact(q.toLowerCase())
 let rows=({lexicon:db.lexicon,songs:db.songs,people:db.people,stories:db.stories,events:db.events,clips:f.cat==='官方投稿'?db.meta.official.map(x=>clip(x.BV)):db.clips,trivia:[...db.trivia,...db.quiz],
 books:db.lines.filter(x=>x.v===Number(arg==='1')),review:db.quiz,mine:Object.keys(state.items).reverse().map(get)})[route]||[]
 rows=rows.filter(x=>{
  const v=item(x.key)
  if(mine&&arg&&!(v[arg]||(arg==='note'&&v.tags)))return false
  if(f.status&&!v[f.status])return false
  if(['source','kind','author','cat','group'].some(k=>f[k]&&x[k]!==f[k]))return false
  if(f.month&&Number(x.date.slice(5,7))!==+f.month)return false
  if(['quiz','tieba'].some(k=>f[k]&&!!x[k].length!==(f[k]==='yes')))return false
  if(f.related==='cuts'||f.related==='play'){
   const timed=f.related==='play'&&moments(x.key).length
   if(!timed&&!relations(x.key).sources.some(r=>r.key[0]==='c'))return false
  }else if(f.related&&!!relations(x.key).sources.length!==(f.related==='yes'))return false
  if(f.timing&&!moments(x.key).some(row=>f.timing==='all'||row.kind===f.timing||(f.timing==='estimate'&&row.floor)))return false
  if(f.origin&&x.key[0]!==({贴吧:'t',Quiz:'q'})[f.origin])return false
  if(f.topic&&!x.tags.includes(f.topic)||f.images&&!x.images?.length)return false
  if(/^#?\d+$/.test(q)&&route==='trivia')return x.key[0]==='t'&&x.id===+q.replace('#','')
  if(q&&x.key[0]==='p'){
   const text=[x.title,x.summary,personText(x),...(mine?[v.note,v.tags]:[])].join(' · ').toLowerCase()
   const visible=compact(text)
   return q.toLowerCase().split(/\s+/).every(w=>text.includes(w)||visible.includes(w))
  }
  if(!q)return true
  const fields=[x.title,x.hint,x.note,x.summary,x.tieba,x.BV,x.author,x.id,x.date,x.topic,x.answer,x.tags,topics(x),x.key[0]==='g'?storyText(x):'',...(route==='events'?moments(x.key).map(m=>m.topic):[]),...(mine?[v.note,v.tags]:[])]
  return fields.some(v=>v!=null&&compact(String(v).toLowerCase()).includes(query))||fields.join(' ').toLowerCase().includes(q.toLowerCase())
 })
 if(route==='people'){
  $('#list').innerHTML=(f.mode?'':graph(rows))+directory(rows,q)
  bindGraph(rows)
  return
 }
 if(route==='lexicon'){
  $('#list').innerHTML=rows.length?`<div class="lexGrid">${rows.map(x=>card(x)).join('')}</div>`:pager(0,1)
  return
 }
 if(route==='songs')rows.sort((a,b)=>({'时间从旧到新':a.date.localeCompare(b.date),'播放量从高到低':b.views-a.views,'播放量从低到高':a.views-b.views})[f.sort]??b.date.localeCompare(a.date))
 if(route==='stories'){
  rows.sort((a,b)=>f.sort==='关联视频最高播放量'?peak(b)-peak(a):f.sort?b.date.localeCompare(a.date):a.date.localeCompare(b.date))
  $('#list').innerHTML=rows.length?`<section class="paper storyIndex"><small>${db.edition.year}　/　${f.sort||'时间从旧到新'} · ${rows.length} 篇</small>${rows.map(s=>storyRow(s,q)).join('')}</section>`:'<p class="empty">没有找到这个梗，试试其他别称。</p>'
  return
 }
 if(route==='events')rows.sort((a,b)=>({'时间从旧到新':a.id-b.id,'时长从长到短':b.sec-a.sec,'时长从短到长':(a.sec||Infinity)-(b.sec||Infinity)})[f.sort]??b.id-a.id)
 if(route==='clips')rows.sort((a,b)=>({'播放量从低到高':a.views-b.views,'投稿从新到旧':b.pubdate.localeCompare(a.pubdate),'投稿从旧到新':a.pubdate.localeCompare(b.pubdate)})[f.sort]??b.views-a.views)
 const size=route==='books'?32:12
 page=Math.min(page,Math.max(1,Math.ceil(rows.length/size)))
 $('#list').innerHTML=`<p class="minor">共 ${rows.length} 条　·　第 ${page} 页</p>`+rows.slice((page-1)*size,page*size).map(x=>card(x,false,q)).join('')+pager(rows.length,page,size)
}
export function filter(el,arg){
 if(el.hasAttribute('data-category')){
  filters.group=el.dataset.category
  page=1
  for(const button of document.querySelectorAll('[data-category]'))button.setAttribute('aria-pressed',String(button===el))
 }
 else if(el.hasAttribute('data-page')){page=+el.dataset.page;$('#filters').scrollIntoView()}
 else{page=1;filters[el.dataset.filter]=el.value}
 list(arg)
}

