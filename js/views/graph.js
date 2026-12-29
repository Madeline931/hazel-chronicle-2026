import {db,get} from '../data.js'
import {h,$,all,go} from '../ui.js'
import {record} from '../achievements.js'

const types=['校园','家人','同期与前辈','后辈与他台','粉丝与作品']
const groups=rows=>[...new Set(rows.map(x=>x.group))]
export function graphEdges(rows){
 const keys=new Set(rows.map(x=>x.key))
 return rows.flatMap(x=>x.see.filter(([id])=>keys.has(id)&&id>x.key).map(([id,why])=>[x.key,id,why]))
}
// Keep the four sectors on a grid so Chinese names never collide.
export function layout(rows){
 return groups(rows).flatMap((group,g)=>rows.filter(x=>x.group===group).map((p,i)=>{
  const cols=g===0||g===3?2:3
  const right=g===1||g===2,col=i%cols,row=Math.floor(i/cols)
  const x=(right?605:86)+148*col
  const y=[42,60,161,362][g]+row*56+(right?col:1-col)*8
  const type=g===2?(/后辈|他台|音源/.test(p.role)?3:2):[0,1,2,4][g]
  return {p,x,y,type}
 }))
}
const shortNames={
 tutors:'英语家教与老师',friend:'绿冻女同学',physics:'初中数理老师',host:'寄宿家庭与坡县',
 rookies:'287与297',holo:'星街与holo',writers:'东野与村上',caster:'玩机器与解说圈'
}
export function graph(rows){
 const nodes=layout(db.people),positions=new Map(nodes.map(n=>[n.p.key,n]))
 const active=new Set(rows.map(x=>x.key))
 function line(a,b,why=''){
  const from=positions.get(a)||{x:418,y:285},to=positions.get(b)
  return `<line data-a="${a}" data-b="${b}" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="${why?'cross':'edge tone'+to.type} ${active.has(b)&&(!a||active.has(a))?'':'dim'}"><title>${h(why||to.p.role)}</title></line>`
 }
 return `<section class="paper map">
 <div class="row between"><b>人物图谱 · ${rows.length}份</b><div class="row"><button data-scale=".2" aria-label="放大图谱">＋</button><button data-scale="-.2" aria-label="缩小图谱">−</button><button data-scale="0">复位</button></div></div>
 <small class="mapHint">左右拖动查看人物，点选节点看简介。</small>
 <div class="mapScroll" tabindex="0"><svg viewBox="0 0 984 576" aria-label="以灰泽满为中心的人物关系图">
 ${nodes.map(n=>line('',n.p.key)).join('')}
 ${graphEdges(db.people).map(edge=>line(...edge)).join('')}
 <g class="hub"><circle cx="418" cy="285" r="70"/><text x="418" y="282">灰泽满</text><text x="418" y="308">Hazel</text></g>
 ${nodes.map(({p,x,y,type})=>{
  const label=shortNames[p.id]||p.title.split(/[（]/)[0].trim().replace(/([\u4e00-\u9fff])([A-Z][A-Za-z]+)$/,'$1')
  const text=label.length>8?label.slice(0,7)+'…':label
  return `<g data-node="${p.key}" tabindex="${active.has(p.key)?0:-1}" aria-label="${h(p.title)}" role="button" class="tone${type} ${active.has(p.key)?'':'dim'}" transform="translate(${x} ${y})"><rect x="-67" y="-20" width="134" height="40" rx="14"/><text y="6">${h(text)}</text></g>`
 }).join('')}</svg></div>
 <div class="row legend">${types.map((label,i)=>`<span class="tone${i}">● ${label}</span>`).join('')}<small>虚线表示档案互引，含对照阅读</small></div>
 <div id="mapInfo" aria-live="polite">选择节点查看档案摘要，拖动画布可移动视角。</div></section>`
}
export function bindGraph(rows){
 const nodes=layout(db.people),active=new Set(rows.map(x=>x.key))
 const view=$('.mapScroll')
 if(!view)return
 const svg=$('svg',view)
 let scale=1,drag
 function zoom(delta){
  scale=delta?Math.max(.6,Math.min(2.4,scale+delta)):1
  svg.style.width=Math.min(984,Math.max(900,view.clientWidth))*scale+'px'
  const selected=nodes.find(n=>active.has(n.p.key))
  const focus=rows.length<db.people.length&&selected
  const align=()=>{
   const left=focus?focus.x/984*view.scrollWidth-view.clientWidth/2:418/984*view.scrollWidth-view.clientWidth/2
   const top=focus?focus.y/576*view.scrollHeight-view.clientHeight/2:(view.scrollHeight-view.clientHeight)/2
   view.scrollTo(Math.max(0,left),Math.max(0,top))
  }
  align();requestAnimationFrame(align)
 }
 zoom(0)
 all('[data-scale]').forEach(btn=>btn.onclick=()=>zoom(Number(btn.dataset.scale)))
 function highlight(el){
  if(!el||el.classList.contains('dim'))return
  const id=el.dataset.node,x=get(id),neighbors=new Set([id])
  for(const edge of all('line',svg)){
   const {a,b}=edge.dataset,hit=a===id||b===id
   edge.classList.toggle('hot',hit)
   if(hit)neighbors.add(a===id?b:a)
  }
  for(const other of all('[data-node]',svg)){
   other.classList.toggle('near',neighbors.has(other.dataset.node))
   other.setAttribute('aria-pressed',String(el===other))
  }
  svg.classList.add('chosen')
  const n=new Set(x.steps.flatMap(s=>(s.videos||[]).map(([v])=>v))).size
  $('#mapInfo').innerHTML=`<strong>${h(x.title)}</strong> · ${h(x.role)} · ${x.steps.length}段 / ${n}条视频　${go(id,'查看完整档案 →')}<p>${h(x.summary)}</p>`
 }
 for(const el of all('[data-node]',svg)){
  el.onpointerenter=e=>{if(!drag&&e.pointerType==='mouse')highlight(el)}
  el.onfocus=()=>highlight(el)
  el.onclick=()=>{highlight(el);record('map')}
  el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();highlight(el);record('map')}}
 }
 view.onpointerdown=e=>{
  if(e.pointerType!=='mouse'||e.button)return
  drag=[e.clientX,e.clientY,view.scrollLeft,view.scrollTop]
 }
 view.onpointermove=e=>{
  if(!drag)return
  const [x,y,left,top]=drag
  if(Math.abs(x-e.clientX)+Math.abs(y-e.clientY)>4){
   view.setPointerCapture(e.pointerId)
   view.scrollTo(left+x-e.clientX,top+y-e.clientY)
  }
 }
 view.onpointerup=view.onpointercancel=view.onlostpointercapture=()=>{drag=null}
 view.onpointerleave=e=>{if(!view.hasPointerCapture(e.pointerId))drag=null}
}
