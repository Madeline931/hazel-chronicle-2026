import {db} from './data.js'
import {state} from './store.js'
import {hours,h,toast} from './ui.js'
import {publicSite} from './community.js'

const key='hazel.stamps.2026'
function history(){
 try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
export function record(action,value=1){
 const log=history()
 log[action]=action==='best'?Math.max(log.best??0,value):(Number(log[action])||0)+1
 try{localStorage.setItem(key,JSON.stringify(log))}catch{return}
 const section=document.querySelector('.stampWall')
 if(section)section.outerHTML=wall()
}
export const rank=p=>p==null?'待测验':p>=95?'风纪手账活字典':p>=80?'老资历紫字':p>=50?'野生绿冻':'路过白字'
export function report(log=history(),items=state.items){
 const seen=id=>items['e'+id]?.seen
 const watched=db.events.filter(e=>seen(e.id))
 const notes=Object.values(items).filter(v=>v.note?.trim()).length
 const badges=[
  ['入学','翻开手账',true],
  ...[10,50,100].map((n,i)=>[['十场','半百','百场'][i],`看完${n}场`,watched.length>=n]),
  ...['人狼村之谜','本所七大不可思议','女鬼桥 1 & 2'].map((s,i)=>[['人狼村','本所','女鬼桥'][i],s+'全通',db.arcs[s].every(seen)]),
  ...[80,95,100].map(p=>[p+'%','测验达到'+p+'%',log.best>=p]),
  ['笔记','写下10条笔记',notes>=10],
  ['翻卡','翻开词典',!!log.lex],
  ['相识','点选图谱人物',!!log.map],
  ['绿冻','召唤头顶绿冻',!!log.jelly],
  ['摸头','来回摸摸满区',!!log.stroke],
  ['散步','让满区散步',!!log.walk]
 ]
 return {badges,watched:watched.length,hours:hours(watched),best:log.best,earned:badges.filter(b=>b[2]).length}
}
export function wall(){
 const r=report()
 return `<section class="paper stampWall"><div class="row between"><h2>手账印章 · ${r.earned}/${r.badges.length}</h2><button class="primary" data-poster>下载战绩海报 PNG</button></div>
 <p>补档${r.watched}场 · ${r.hours}小时　测验最高${r.best==null?'分待解锁':r.best+'% · '+rank(r.best)}</p>
 <div class="stamps">${r.badges.map(([name,desc,earned])=>`<div class="${earned?'earned':''}"><b>${name}</b><small>${earned?'✓ ':''}${h(desc)}</small></div>`).join('')}</div></section>`
}

async function art(path){
 const img=new Image()
 img.src='./assets/'+path
 await img.decode()
 return img
}
export async function poster(){
 const r=report()
 const [jelly,figure]=await Promise.all([art('jelly.webp'),art('outfits/'+state.cover+'.webp')])
 const canvas=document.createElement('canvas')
 canvas.width=900;canvas.height=1600
 const c=canvas.getContext('2d')
 function box(x,y,w,height,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,height,r);c.fill()
 }
 function print(text,x,y,size,color='#234536',align='left'){
  c.fillStyle=color;c.font='bold '+size+'px "Microsoft YaHei", sans-serif'
  c.textAlign=align;c.fillText(text,x,y)
 }
 box(0,0,900,1600,0,'#faf9f5')
 for(let n=0;n<1600;n+=32){
  box(0,n,900,1,0,'#dae7de')
  box(n,0,1,1600,0,'#dae7de')
 }
 box(36,38,828,1520,36,'#ffffff')
 box(62,70,776,675,32,'#e5f6e9')
 c.drawImage(jelly,92,100,76,76*jelly.height/jelly.width)
 print('高一八班  /  2026',182,148,30,'#25744c')
 print('灰泽满Hazel',94,243,54)
 print('我的风纪手账',94,309,44)
 print('已补档',96,417,28)
 print(r.watched+'场',94,508,78,'#25744c')
 print(r.hours+'小时',98,568,36)
 const scale=Math.min(423/figure.width,530/figure.height)
 c.drawImage(figure,620-figure.width*scale/2,745-figure.height*scale,figure.width*scale,figure.height*scale)
 print('绿冻浓度 · 最高纪录',98,819,31)
 print((r.best==null?'':r.best+'%  ')+rank(r.best),98,887,47,'#25744c')
 print('手账印章  '+r.earned+' / '+r.badges.length,98,982,30)
 r.badges.forEach(([name,,earned],i)=>{
  const x=177+i%4*182,y=1064+Math.floor(i/4)*105
  const color=earned?'#25744c':'#afbcb3'
  c.save();c.translate(x,y);c.rotate((i%3-1)*.045)
  box(-79,-40,158,80,26,color);box(-75,-36,150,72,23,earned?'#effbf0':'#fff')
  print(earned?name:'·',0,11,31,color,'center');c.restore()
 })
 print('灰泽满Hazel · 非官方粉丝手账',450,1474,23,'#506d60','center')
 print(publicSite,450,1522,25,'#25744c','center')
 return canvas
}
export async function downloadPoster(){
 try{
  const canvas=await poster()
  const a=document.createElement('a')
  a.href=canvas.toDataURL('image/png');a.download='Hazel-2026-report.png';a.click()
 }catch{toast('封面暂时无法读取，请联网重试')}
}
