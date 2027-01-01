import {calendar} from './year.js'
import {db,event,clip} from './data.js'
import {item} from './store.js'
import {icon,h,hours,go,dur,link,bv} from './ui.js'
export function heatmap(home=false){
 const days=new Map()
 for(const x of db.events){
  if(!days.has(x.date))days.set(x.date,[])
  days.get(x.date).push(x)
 }
 let cells='',months=''
 const {year}=db.edition,{length,offset}=calendar(year)
 for(let i=0;i<length;i++){
  const date=new Date(Date.UTC(year,0,1+i)).toISOString().slice(0,10)
  const rows=days.get(date)||[],sec=rows.reduce((n,x)=>n+x.sec,0)
  const level=!rows.length?0:sec<5400?1:sec<10800?2:sec<18000?3:4
  const col=Math.floor((i+offset)/7)+2,row=(i+offset)%7+2
  const tip=date+'　'+(rows.length?rows.map(x=>x.title+' · '+dur(x.sec)).join('\n'):'暂无开播记录')
  if(date.endsWith('-01'))months+=`<small style="grid-column:${col}/span 3;grid-row:1">${Number(date.slice(5,7))}月</small>`
  cells+=`<a style="grid-area:${row}/${col}" class="square l${level}" data-tip="${h(tip)}" aria-label="${h(tip)}" ${level?'href="#day/'+date+'"':''}>${rows.length&&rows.every(x=>item(x.key).seen)?'✓':''}</a>`
 }
 return `<section class="paper heat"><div class="row between"><h2>${icon('calendar')} 开播足迹</h2>${home?' <a href="#events">直播编年 '+icon('arrow')+'</a>':'<small>点击色块回看当天</small>'}</div>
 <div class="metrics">${[[db.events.length,'场直播'],[days.size,'个开播日'],[hours(db.events),'小时录像']].map(([n,u])=>`<span><b>${n}</b>${u}</span>`).join('')}</div>
 <div class="scroll"><div class="calendar">${months}${[2,4,6,8].map((r,i)=>`<small style="grid-area:${r}/1">${'一三五日'[i]}</small>`).join('')}${cells}</div></div>
 <div class="legend"><small>${year}年 · 北京时间</small><small>少</small><i class="square l0"></i><i class="square l1"></i><i class="square l2"></i><i class="square l3"></i><i class="square l4"></i><small>多</small></div></section>`
}
function monthly(){
 const data=Array.from({length:12},(_,i)=>db.events.filter(x=>Number(x.date.slice(5,7))===i+1))
 const max=Math.max(...data.map(x=>x.length)),peak=Math.max(...data.map(hours))
 let points=''
 const bars=data.map((a,i)=>{
  const x=34+i*55,y=205-a.length/max*156,z=205-hours(a)/peak*178
  points+=x+','+z+' '
  return `<g><title>${i+1} 月 · ${a.length} 场 · ${hours(a)} 小时</title><rect x="${x-13}" y="${y}" width="26" height="${205-y}" rx="4" fill="#7bd39e"/><text x="${x}" y="194">${a.length}</text><text x="${x}" y="227">${i+1} 月</text><circle cx="${x}" cy="${z}" r="4" fill="#c85a62"/><text x="${x}" y="${z-10}">${hours(a)}</text></g>`
 }).join('')
 return `<section class="paper"><h2>每月开播记录</h2><p>绿柱 · 场次　<span class="red">红线 · 录像小时</span>　两项各自按月峰值缩放</p><div class="scroll"><svg class="plot" viewBox="0 0 675 240" role="img" aria-label="${db.edition.year}每月开播场次与已知时长">${bars}<polyline fill="none" stroke="#c85a62" stroke-width="2" points="${points}"/></svg></div></section>`
}
function ring(title,a,k){
 const counts={}
 a.forEach(x=>counts[x[k]]=(counts[x[k]]||0)+1)
 let offset=0,key=''
 const circles=Object.entries(counts).sort((x,y)=>y[1]-x[1]).map(([label,n],i)=>{
  const color=['#4dbe78','#edb655','#829bc9','#cf7377','#98d3c0','#aa91c2','#bada72','#66948b','#b89578'][i]
  const v=n/a.length*100
  key+=`<div><i style="background:${color}"></i>${label}　${n} · ${v.toFixed(1)}%</div>`
  const s=`<circle cx="60" cy="60" r="48" pathLength="100" stroke="${color}" stroke-dasharray="${v} ${100-v}" stroke-dashoffset="${-offset}"/>`
  offset+=v;return s
 }).join('')
 return `<section class="paper"><h2>${title}</h2><div class="ring"><svg viewBox="0 0 120 120"><g transform="rotate(-90 60 60)" stroke-width="17" fill="none">${circles}</g><text x="60" y="66">${a.length}</text></svg><div>${key}</div></div></section>`
}
export function stats(){
 const rank=(title,a,k)=>`<section class="paper"><h2>${title} · TOP 10</h2><ol>${[...a].sort((a,b)=>b[k]-a[k]).slice(0,10).map(x=>`<li>${go(x.key,(x.date?x.date.slice(5)+' ':'')+x.title)} <b>${x.sec?dur(x.sec):x.views.toLocaleString()}</b></li>`).join('')}</ol></section>`
 return `<section class="paper"><h2>心之壁破冰时间线</h2><div class="timeline">${Object.entries(db.meta.milestones).map(([id,title])=>{
 const x=event(id)
 return `<div><small>${x.date}</small><h3>${go(x.key,title)}</h3>${link(bv(({56:'BV1159NBdEVT',76:'BV1MDovBsEAf',110:'BV1LcJF63EjY',141:'BV1WE3g6cEFX',158:'BV173uG6dE1L',169:'BV1PX826EEt6',195:'BV1GVeK6tE8M',257:'BV1Q9yLz4Emi',273:'BV1aiCGzEEBN',282:'BV1B1S8zoEXV',283:'BV1PXSbzPEzs',290:'BV1xc24znErH'})[id]||x.clips[0]),'相关切片')}</div>`
 }).join('')}</div></section>`+monthly()+`<div class="grid">${ring('直播类型',db.events,'kind')}${ring('核心切片分类',db.clips,'cat')}${rank('最长单场',db.events,'sec')}${rank('播放量快照',db.clips,'views')}</div>
 <details class="paper"><summary>交叉验证边界与待核线索</summary>
 <p>${db.events.length} 条中有 ${db.events.filter(e=>e.source==='官方').length} 条官方、${db.events.filter(e=>e.source==='民间补档').length} 条补档和 ${db.events.filter(e=>e.source==='仅切片佐证').length} 条仅有切片佐证。${db.events.reduce((n,e)=>n+e.subs.length,0)} 个子段不重复累计。主本共 ${dur(db.events.reduce((n,e)=>n+e.sec,0))}，包含两次推流测试，断流重开可能拆成多条。空白日期表示档案未收录。</p>
 <p>贴吧 #62 提到的 5 月下旬棉花糖回缺少日期和 BV，未计入。${link(bv('BV1Pi2FzrERf'),'女仆新衣切片')}标题误标11月27日。简介注明11月13日23点场，首帧显示23:01，归入 ${go('e250','#250')}。</p>
 <p>12 月 20 日双 P 重复部分已扣除。12 月 22 日官录两 P 间缺 3:15:09，民录暂不累加。Q51、52、55 引用民间长切。专题按关联场次累计整个主本，同场可跨多个专题。类型按标题和摘要归类，观赛与同步看含推定场次。</p></details>`
}


