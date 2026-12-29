import {get} from '../data.js'
import {h,icon,mark} from '../ui.js'
import {stepView,bookRefs} from './stories.js'

export function personRow(p,q=''){
 const extra=q&&p.aliases.find(a=>a.toLowerCase().includes(q.toLowerCase())&&!p.title.includes(a))
 return `<a class="personRow" href="#item/${p.key}">
  <span><strong>${mark(p.title,q)}</strong><small>${mark(p.role,q)}</small></span>
  <span class="personSummary">${extra?mark(extra,q)+' · ':''}${mark(p.summary,q)}</span>${icon('arrow')}</a>`
}
export function directory(rows,q){
 if(!rows.length)return '<p class="empty">没有找到这个称呼，试试“室友”或“师傅”。</p>'
 return `<div class="paper peopleIndex">${[...new Set(rows.map(p=>p.group))].map(group=>{
  const items=rows.filter(p=>p.group===group)
  return `<section><h2>${h(group)}<small>${items.length} 份</small></h2>
    <div>${items.map(p=>personRow(p,q)).join('')}</div></section>`
 }).join('')}</div>`
}
export function personView(p){
 const see=(p.see||[]).filter(([key])=>get(key)).map(([key,reason])=>
  `<a class="personSee" href="#item/${key}"><strong>${h(get(key).title)} ${icon('arrow')}</strong><small>${h(reason)}</small></a>`).join('')
 return `<div class="storyPage personPage">
  <div class="row between"><a href="#people">← 人物关系档案</a><small>${h(p.group)}</small></div>
  <h1>${h(p.title)} <small>${h(p.role)}</small></h1>
  <div class="tags"><small>资料日期 · ${h(p.span)}</small>${p.tags.map(t=>`<span class="chip">${h(t)}</span>`).join('')}</div>
  <p class="storyLead">${h(p.summary)}</p>
  <ol class="storySteps">${p.steps.map(stepView).join('')}</ol>
  ${bookRefs(p)}
  ${see?`<section class="seeAlso"><h2>接着读</h2><div>${see}</div></section>`:''}
 </div>`
}
