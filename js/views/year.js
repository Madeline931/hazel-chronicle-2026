import {chapters} from '../year.js'
import {db,event} from '../data.js'
import {heading,icon,link,bv,go,pad,hours,h} from '../ui.js'

export function yearView(tabs){
 const contents=chapters.map((c,i)=>`<a href="#year/${i+1}" title="${h(c.title)}">${i+1}月</a>`).join('')
 const pages=chapters.map(({title,text,after,events,video,watch,extra},i)=>{
  const m=i+1
  const month=db.events.filter(e=>Number(e.date.slice(5,7))===m)
  const anchors=events.map(([id,label])=>go('e'+id,event(id).date.slice(5).replace('-','.')+'·'+label)).join('')
  return `<section id="chapter-${m}" class="monthPage" aria-labelledby="month-${m}">
   <div class="monthStamp"><a href="#year/${m}">${pad(m)}月</a><a href="#events/${m}">${month.length}条记录${icon('arrow')}</a>
   <small>已收录${hours(month)}小时</small></div>
   <div><h2 id="month-${m}">${h(title)}</h2><p>${h(text)}</p><p>${h(after)}</p>
   <div class="row readMore">${link(bv(video),'▶ '+watch,'primary')}${extra?go(...extra):''}</div>
   <div class="row monthDates">${anchors}</div></div>
  </section>`
 }).join('')
 return heading('年度回忆录','从“放学等我”到十万粉歌回',1)+tabs+
 `<div class="yearIndex" role="navigation" aria-label="按月阅读">${contents}</div>
 <article class="paper memoir">${pages}<div class="row between"><small>2026年1月16日—12月28日</small><a href="#year">回到年初 ↑</a></div></article>`
}

export function bindReader(){
 const bar=document.querySelector('header')
 const resize=()=>document.documentElement.style.setProperty('--barHeight',bar.offsetHeight+'px')
 resize()
 new ResizeObserver(resize).observe(bar)
 const track=()=>{
  const index=document.querySelector('.yearIndex')
  if(!index)return
  const bottom=index.getBoundingClientRect().bottom+40
  const atEnd=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2
  const current=atEnd?12:Math.max(1,[...document.querySelectorAll('.monthPage')].filter(el=>el.getBoundingClientRect().top<=bottom).length)
  for(const a of index.children){
   if(a.hash==='#year/'+current)a.setAttribute('aria-current','location')
   else a.removeAttribute('aria-current')
  }
 }
 window.addEventListener('scroll',track,{passive:true})
 window.addEventListener('resize',track)
 return arg=>{
  resize()
  const target=document.getElementById('chapter-'+arg)
  if(target)target.scrollIntoView()
  else window.scrollTo(0,0)
  track()
 }
}
