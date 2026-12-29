import {db,get} from './data.js'
import {item,patch} from './store.js'
import {dialog,$,go,bv,link,h,dur,pick} from './ui.js'

export const options=['随便抽','高能杂谈','恐怖游戏鬼叫','听歌放松','同步视听','联动整活','10分钟内碎片切片']
export function candidates(choice,unseen){
 const events=db.events.filter(x=>x.url&&x.sec&&x.kind!=='推流测试')
 const clips=db.clips.filter(x=>x.dur_sec>0)
 const picks=[
  ()=>[...events,...clips],
  ()=>events.filter(x=>x.kind==='杂谈与日常'&&x.clips.some(id=>get('c'+id).views>=35000)),
  ()=>events.filter(x=>/女鬼桥|乌合之众|恐怖游戏|恐游/.test(x.title+x.summary)),
  ()=>db.songs.filter(x=>x.sec&&['直播歌切','官方翻唱','联动合唱'].includes(x.group)).map(x=>get(x.source)).filter(x=>x.dur_sec>0),
  ()=>events.filter(x=>x.kind==='同步视听'),
  ()=>events.filter(x=>x.kind==='联动'||db.arcs['277 及跨期联动'].includes(x.id)),
  ()=>clips.filter(x=>x.dur_sec<=600)
 ]
 return [...new Set(picks[choice]())].filter(x=>!unseen||!item(x.key).seen)
}
export function lottery(cheer){
 dialog('今晚看哪场？',`<div class="row">
 <select id="pref" aria-label="内容偏好">${options.map((s,i)=>`<option value="${i}">${s}</option>`).join('')}</select>
 <label><input type="checkbox" id="unseen" checked>跳过已看完</label></div>
 <div id="ticket" aria-live="polite">选好偏好，摇一张今晚的补档签。</div>
 <button class="primary" id="shake">摇签</button>`)
 let last
 $('#shake').onclick=e=>{
  const i=+$('#pref').value,pool=candidates(i,$('#unseen').checked),area=$('#ticket')
  const x=pick(pool.length>1?pool.filter(x=>x!==last):pool)
  if(!x){area.textContent='这个条件下没有可抽的记录，换个偏好试试。';return}
  last=x
  const reasons=['给今晚留个惊喜','有播放量达到3.5万的关联切片','找一场恐怖游戏实况','从满歌单里挑了一段','打开录像一起看','有伙伴一起上场','十分钟内就能看完']
  area.innerHTML=`<div class="slip"><small>${x.date||x.pubdate} · ${dur(x.sec||x.dur_sec)}</small><h3>${h(x.title)}</h3>
  <p>${reasons[i]}</p><div class="tags">${link(x.url||bv(x.BV),'去B站看','chip')}${go(x.key,'查看详情')}<button data-keep>${item(x.key).pin?'已在待补档':'加入待补档'}</button></div></div>`
  $('[data-keep]').onclick=()=>{
   patch(x.key,{pin:true})
   $('[data-keep]').textContent='已在待补档'
  }
  e.target.textContent='再抽一张'
  cheer()
 }
}
