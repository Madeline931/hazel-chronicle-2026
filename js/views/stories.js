import {playerButton} from '../player.js'
import {db,get,clip,event} from '../data.js'
import {h,link,go,icon,mark,num,bv,dur} from '../ui.js'
import {timeLinks} from '../moments.js'

export function storyLinks(key){
 return [[db.storyRefs,'经典梗百科'],[db.peopleRefs,'人物档案']].map(([index,label])=>{
  const rows=index.get(key)||[]
  return rows.length?`<div class="tags storyRefs"><small>${label}</small>${rows.map(s=>go(s.key,s.title)).join('')}</div>`:''
 }).join('')
}
function videoLink(id,title,part){
 const c=clip(id)
 if(!c)return ''
 const label=part?'P'+part+' '+title:title+(c.dur_sec?' · '+dur(c.dur_sec):'')
 return `<span class="playPair">${link(bv(id)+(part?'?p='+part:''),label,'chip')}${playerButton(id,part)}</span>`
}
export function stepView(step){
 const sources=[]
 for(const id of step.events||[]){
  const x=event(id)
  if(!x)continue
  sources.push(go(x.key,(step.label?x.date.slice(5)+' ':'')+num(id)+' '+x.title))
  if(x.url)sources.push(link(x.url,step.events.length>1?num(id)+' 回放':'整场回放'))
 }
 for(const id of step.floors||[]){
  const x=get('t'+id)
  if(!x)continue
  sources.push(go(x.key,'贴吧 #'+id+' 楼'))
  for(const [file,alt] of x.images){
   const i=db.images.findIndex(p=>p.src==='tieba/'+file)
   if(i>=0)sources.push(`<button data-photo="${i}">${icon('book')}${h(alt)}</button>`)
  }
 }
 const videos=(step.videos||[]).map(v=>videoLink(...v)).join('')
 const points=(step.questions||[]).map(n=>timeLinks('q'+n)).join('')+(step.estimates||[step.estimate]).filter(Boolean).map(n=>timeLinks('t'+n)).join('')
 const stamp=step.label?`<b class="stepLabel">${h(step.label)}</b>`:`<time datetime="2026-${step.day}">${step.day.replace('-','.')}</time>`
 return `<li>${stamp}
  <div><h3>${h(step.name)}</h3><p>${h(step.body)}</p>
  ${videos?`<div class="tags">${videos}</div>`:''}${points}
  ${sources.length?`<div class="row footnotes">${sources.join('')}</div>`:''}</div></li>`
}
export function storyRow(s,q=''){
 return `<div class="storyRow"><time datetime="${s.date}">${s.date.slice(5).replace('-','.')}<small>${h(s.group)}</small></time>
  <div><h2><a href="#item/${s.key}">${mark(s.title,q)} →</a></h2><p>${mark(s.summary,q)}</p></div>
  ${videoLink(s.lead,s.leadText)}</div>`
}
export function bookRefs(s){
 const index=s.key[0]==='p'?db.peopleRefs:db.storyRefs
 const books=(s.books||[]).map(([key])=>get(key)).filter(x=>x&&index.get(x.key)?.includes(s))
 const links=books.map(x=>`<button class="line" data-related="${x.key}"><small>${x.v?'自制投稿':'原版'}</small><span>${h(x.title)}</span>${icon('search')}</button>`).join('')
 return links?`<details><summary>宝宝文学里的写法 · ${books.length} 句</summary>${links}</details>`:''
}
export function storyView(s){
 const i=db.stories.indexOf(s),prev=db.stories[i-1],next=db.stories[i+1]
 return `<div class="storyPage"><div class="row between"><a href="#stories">← 经典梗百科</a>
  <small>2026　/　${s.steps.length} 段记录</small></div>
  <h1>${h(s.title)}</h1><p class="storyLead">${h(s.summary)}</p>
  <ol class="storySteps">${s.steps.map(stepView).join('')}</ol>
  ${storyLinks(s.key)}${bookRefs(s)}
  <div class="row between storyNav">${prev?go(prev.key,'← '+prev.title):'<span></span>'}
  ${next?go(next.key,next.title+' →'):'<a href="#stories">返回全部词条 →</a>'}</div></div>`
}
