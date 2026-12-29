import {h,go,num} from '../ui.js'
import {get} from '../data.js'
import {timeLinks} from '../moments.js'
import {contribute} from '../community.js'

export function lexCard(x,actions,open=false){
 const refs=x.refs.map(key=>{
  const type=key[0],v=get(key)
  const label=({e:num(v.id),t:'#'+v.id+'楼',q:'Q'+v.id,b:'宝宝文学·'+v.id,c:'切片·'+v.title.slice(0,24)})[type]||v.title
  return go(key,label)+(type==='q'?timeLinks(key):'')
 }).join('')
 return `<article class="paper lexCard">
  <button class="flip" aria-label="${h(x.title)} · 翻面" aria-pressed="${open}" data-flip="${x.key}">
   <span class="leaf"><span class="front"><small>${x.group} · 点击翻面</small><strong>${h(x.title)}</strong>${h(x.hint)}</span>
   <span class="back"><b>${h(x.title)} · 释义</b>${h(x.summary)}</span></span>
  </button>
  <div class="lexRefs tags" ${open?'':'hidden'}>${refs}${contribute(x)}</div>
  <div class="row between">${go(x.key,'词条直链')}${actions(x.key)}</div>
 </article>`
}
export function flipCards(selector,open){
 for(const btn of document.querySelectorAll(selector)){
  const show=open??(btn.getAttribute('aria-pressed')!=='true')
  btn.setAttribute('aria-pressed',String(show))
  btn.nextElementSibling.hidden=!show
 }
}
