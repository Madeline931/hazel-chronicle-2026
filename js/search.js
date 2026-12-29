import {contribute} from './community.js'
import {buildRelations,relations,sourceText} from './relations.js'
import {buildMoments,moments,timeLinks} from './moments.js'
import {topics as clipTopics} from './topics.js'
import {storyText} from './stories.js'
import {personText} from './people.js'
import {storyLinks} from './views/stories.js'
import {db,records,get} from './data.js'
import {h,$,icon,dialog,mark,num,link,bv} from './ui.js'
import {react} from './live2d-mascot.js'
import {manquReact} from './manqu-pet.js'
import {chapters} from './year.js'
const names={l:'满语词典',s:'满歌单',g:'经典梗百科',p:'人物档案',e:'直播编年',c:'切片与投稿',t:'贴吧冷知识',q:'Quiz题库',b:'宝宝文学',y:'年度回忆录'}
const norm=s=>s.toLowerCase().replace(/[\s，。？！、：“”《》·（）【】#_\-]/g,'')
let entries=[],last='',matches={}
export function index(){
 buildRelations()
 buildMoments()
 entries=[]
}
export function prepareSearch(){
 if(entries.length)return
 entries=[...records.values()].map(x=>{
  const group=x.key[0]
  const label=({l:x.title,s:x.title,p:x.title,g:x.title,e:x.date+' '+num(x.id),c:x.author,t:'#'+x.id+' 楼',q:'Q'+x.id,b:x.v?'投稿版':'原版'})[group]
  if(group==='g'||group==='p'){
   const text=x.summary+' · '+(group==='g'?storyText(x):personText(x))
   return {key:x.key,label,group,text,body:[label,text].map(norm).join(' '),lead:[label,...x.aliases].map(norm).join(' ')}
  }
  const topics=group==='e'?[clipTopics(x),...moments(x.key).map(a=>a.topic)].filter(Boolean).join('、'):''
  const summary=x.summary==='杂谈，已定位的话题见右栏'?'':x.summary
  const text=[x.title,...(x.images||[]).map(a=>a[1]),summary,x.tieba,topics,x.hint,x.original,x.BV,x.topic,x.answer,x.author,x.kind,x.cat,x.tags?.join(' '),x.group,x.pubdate,x.note,
   ...Object.entries(db.arcs).filter(([,a])=>group==='e'&&a.includes(x.id)).map(([s])=>s)].filter(Boolean).join(' · ')
  return {key:x.key,label,group,text,body:norm(label+' '+text),lead:norm(x.title)}
 })
 chapters.forEach((c,i)=>{
  const label=(i+1)+'月·'+c.title
  const text=[c.text,c.after,...c.events.map(([,s])=>s)].join('·')
  entries.push({key:'y'+(i+1),label,group:'y',text,body:[label,text,'年度回忆录'].map(norm).join(' '),lead:norm(label)})
 })
}
function distance(text,term){
 if(text.includes(term))return 0
 if(term.length<4)return -1
 let at=0
 for(const ch of term){
  const pos=text.indexOf(ch,at)
  if(pos<0||(at&&pos-at>4))return -1
  at=pos+1
 }
 return 1
}
export function find(q){
 const words=q.toLowerCase().split(/\s+/).map(norm).filter(Boolean)
 const result={g:[],p:[],e:[],c:[],t:[],q:[],b:[],l:[],s:[],y:[]}
 if(!words.length)return result
 prepareSearch()
 for(const x of entries){
  const d=words.map(w=>'gpy'.includes(x.group)&&!x.body.includes(w)?-1:distance(x.body,w))
  if(d.includes(-1))continue
  result[x.group].push({...x,score:d.reduce((s,n)=>s+3*n,0)+(words.every(w=>x.lead.includes(w))?0:1)})
 }
 for(const a of Object.values(result))a.sort((x,y)=>x.score-y.score)
 // A name or nickname should take precedence over a passing mention in a story.
 if(result.p[0]?.score===0&&result.g[0]?.score!==0){
  const {p,...rest}=result
  return {p,...rest}
 }
 return result
}
function results(rows,q){
 return rows.map(({key,label,text})=>{
  const lower=text.toLowerCase()
  const words=q.toLowerCase().split(' ').filter(Boolean)
  const matched=words.find(w=>lower.includes(w))
  const tokens=matched||'gpy'.includes(key[0])?q:[...new Set(norm(q))].join(' ')
  const pos=Math.max(0,lower.indexOf(matched||tokens[0]||'')-25)
  const play=key[0]==='q'||key[0]==='b'?timeLinks(key):''
  const href=key[0]==='y'?'#year/'+key.slice(1):'#item/'+key
  return `<a class="hit" href="${href}"><small>${mark(label,q)}</small><span>${pos?'…':''}${mark(text.slice(pos,pos+126),tokens)}${text.length>pos+126?'…':''}</span></a>${play}`
 }).join('')
}
function draw(){
 $('#matches').innerHTML=Object.entries(matches).map(([k,a])=>a.length?`<details open><summary>${names[k]} · ${a.length}</summary>${results(a.slice(0,6),last)}${a.length>6?`<button data-more="${k}">查看余下 ${a.length-6} 条</button>`:''}</details>`:'').join('')||'<p>没有找到相关记录，试试更短的关键词。</p>'
}
export const hot=['太行山','女室友','赛马娘','mua','玉佩','甜甜姐','277联动','同步视听','红温','人狼村']
export const chips=list=>list.map(x=>`<button class="chip" data-query="${h(x)}">${h(x)}</button>`).join('')
export function search(q=''){
 dialog('全站搜梗',`<label class="search">${icon('search')}<input id="query" maxlength="80" placeholder="输入关键词、日期、BV 或楼号" autocomplete="off"></label><div class="tags">${chips(hot)}</div><div id="matches"></div>`,'drawer')
 const input=$('#query')
 input.value=q;input.focus()
 input.oninput=()=>{
  last=input.value.trim()
  if(!last){$('#matches').innerHTML='';return}
  matches=find(last);draw()
  if(/丈育|红温|吓飞手柄/.test(last)&&Object.values(matches).some(a=>a.length)){react('search');manquReact('search')}
 }
 input.oninput()
}
export function more(el){el.outerHTML=results(matches[el.dataset.more].slice(6),last)}
const sections={
 c:'切片与投稿',e:'相关场次',q:'Quiz 题目与时间点',t:'贴吧线索',b:'宝宝文学'
}
function sourceHit(x,terms){
 const group=x.key[0]
 const label={e:()=>x.date+' '+num(x.id),c:()=>x.seq.length?x.seq.map(num).join('、'):'视频',
  t:()=>'#'+x.id+' 楼',q:()=>'Q'+x.id+' · '+x.time,b:()=>x.v?'自制投稿':'原版'}[group]()
 const body=sourceText(x)
 // Center the excerpt on the first relevant phrase, including for multi-story floors.
 const lower=body.toLowerCase()
 const at=terms.map(w=>lower.indexOf(w.toLowerCase())).filter(i=>i>=0)
 const start=body.length>155&&at.length?Math.max(0,Math.min(...at)-32):0
 const end=start+155
 const excerpt=(start?'…':'')+mark(body.slice(start,end),terms.join(' '))+(body.length>end?'…':'')
 const play=group==='c'?link(bv(x.BV),'播放切片','chip'):''
 return `<a class="hit" href="#item/${h(x.key)}"><small>${h(label)}</small><span>${excerpt}</span></a>${play}`
}
export function related(k){
 const x=get(k)
 if(!x)return
 const {sources,terms,note}=relations(k)
 const reverse=k[0]!=='b'
 const groups=Object.entries(sections).map(([type,title])=>{
  const rows=sources.filter(r=>r.key[0]===type)
  if(!rows.length)return ''
  return `<details open><summary>${title} · ${rows.length}</summary>${rows.map(r=>sourceHit(r,terms)).join('')}</details>`
 }).join('')
 const hint=reverse?'下列句子提到了这条素材中的内容。':
  !groups?'档案里暂未定位到这句话的对应素材。':note||'以下素材涉及句中的部分内容。点击条目可查看原文和上下文。'
 const extra=reverse?'':`<h3>继续全站搜索</h3><div class="tags">${chips(terms)}<button data-query="">自定义关键词 ${icon('search')}</button></div>`
 const play=!reverse&&moments(k).length?'<h3>按时间回看</h3>'+timeLinks(k):''
 dialog(reverse?'相关句子':'关联素材',`<blockquote>${h(x.title)}</blockquote>${storyLinks(k)}<p>${h(hint)}</p>${play}<div id="matches">${groups}</div>${extra}${!reverse&&!groups?contribute(x):''}`,'drawer')
}
