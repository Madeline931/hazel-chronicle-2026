import {db,get} from './data.js'
import {relations} from './relations.js'
import {dur,link,num} from './ui.js'

// Floor, archive sequence, pinned recording, elapsed seconds, subject, lower bound.
// Only relative positions in replies belong here. On-screen clocks are wall times.
const estimates=[
 [356,4,'BV1Yxk4BBEYo',3720,'《伊豆的舞女》书皮'],
 [359,60,'BV1TzSSBCEKy',1820,'帮人代写作业'],
 [358,61,'BV19uDiBSEbK',270,'逛海洋馆解压'],
 [366,245,'BV1mwW86dEu2',7200,'游戏群换情头',true],
 [367,245,'BV1mwW86dEu2',9600,'收集指尖陀螺'],
 [376,251,'BV1xKsL6DEZc',480,'玉佩断绳'],
 [377,252,'BV1JisW6AEuH',3600,'三个交心朋友'],
 [400,263,'BV1tf1gzkENA',8940,'满弟的手机铃声']
]

// Only the named topic in a floor is covered, never all claims in the post.
const floorTopics={
 3:[98],9:[26],18:[43,77],35:[8],52:[51,52],67:[45],68:[26],75:[57],86:[29],
 117:[114],118:[35],136:[49],161:[116],193:[114],226:[101],229:[61],
 232:[119],270:[70],313:[62]
}

const byKey=new Map()
export const moments=key=>byKey.get(key)||[]
function add(key,point){
 const list=moments(key)
 if(!list.some(x=>x.url===point.url))list.push(point)
 byKey.set(key,list)
}
export function buildMoments(){
 byKey.clear()
 for(const q of db.quiz){
  let url
  try{url=new URL(q.url)}catch{continue}
  if(url.origin!=='https://www.bilibili.com'||!/^\/video\/BV[\w]{10}\/?$/.test(url.pathname))continue
  const sec=Number(url.searchParams.get('t'))
  const bv=url.pathname.split('/')[2]
  if(!url.searchParams.has('t')||!Number.isInteger(sec)||sec<0||
   Number(url.searchParams.get('p')||1)!==q.p)continue
  if(q.seq&&get('e'+q.seq)?.BV!==bv)continue
  const point={url:q.url,topic:q.topic,sec,p:q.p,seq:q.seq,id:q.id,kind:q.seq?'quiz':'clip'}
  add(q.key,point)
  if(q.seq)add('e'+q.seq,point)
  else if(get('c'+bv))add('c'+bv,point)
 }
 for(const [floor,ids] of Object.entries(floorTopics)){
  for(const id of ids)for(const point of moments('q'+id))add('t'+floor,point)
 }
 for(const [floor,seq,bv,sec,topic,after] of estimates){
  const event=get('e'+seq)
  if(event?.BV!==bv||event.url!=='https://www.bilibili.com/video/'+bv+'/'||sec>=event.sec||!get('t'+floor))continue
  const url=new URL(event.url)
  url.searchParams.set('t',sec)
  const point={url:url.href,topic,seq,sec,floor,kind:after?'after':'approx'}
  add('e'+seq,point)
  add('t'+floor,point)
 }
 for(const e of db.events)moments(e.key).sort((a,b)=>(a.p||1)-(b.p||1)||a.sec-b.sec)
 for(const line of db.lines){
  for(const src of relations(line.key).sources){
   for(const point of moments(src.key)){
    // Never inherit unrelated topics from the same event or a multi-story floor.
    if(src.key[0]==='q'||(src.key[0]==='t'&&point.floor===src.id))add(line.key,point)
   }
  }
 }
}
export function timeLinks(key){
 const rows=moments(key)
 if(!rows.length)return ''
 const buttons=rows.map(point=>{
  const {url,seq,sec,p,kind,topic,id,floor}=point
  const source=seq?num(seq):'民间长切'
  const ref=id?'Q'+id:'贴吧 #'+floor
  const time=kind==='after'?'从 '+dur(sec)+' 往后找':(p?'P'+p+' ':'约 ')+dur(sec)
  return link(url,`${topic} · ${key[0]==='e'?'':source+' · '}${ref} · ${time}`,'chip')
 }).join('')
 const note=rows.some(x=>x.floor)?'<small>贴吧时间来自楼中楼，按整场估算。若视频分 P，进度可能有偏差。</small>':''
 return `<div class="tags" data-moments="${key}">${buttons}</div>${note}`
}
