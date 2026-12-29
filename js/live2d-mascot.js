import {names,makeTrack,sample} from './live2d/expressions.js'
import {motions,sampleMotion,overlayMotion} from './live2d/motions.js'
import {icon,$,h,img,pick} from './ui.js'
import {db} from './data.js'
let engine,track=makeTrack('normal'),motion='',since=0,motionAt=0,last=0,mx=0,my=0,base
const mobileMq=matchMedia('(max-width:760px)')
let collapsed=mobileMq.matches,still=false,closeup=false,ready=false,failed=false
const host=$('#mascot')
function speak(text,key){
 const box=$('#speech')
 box.innerHTML=`<button class="sayclose" id="sayClose" aria-label="关闭气泡">×</button>`+h(text)+(key?` <a href="#item/${key}">出处 ↗</a>`:'')
 box.hidden=false;clearTimeout(box.timer)
 box.timer=setTimeout(()=>box.hidden=true,7500)
}
function pose(face,move){
 if(face){track=makeTrack(face);since=performance.now();host.dataset.face=face}
 if(move){motion=move;motionAt=performance.now();host.dataset.motion=move}
}
export function react(action){
 const [a,b,msg]=({
  right:[['smile','proud','eager'],['agree','sway']],
  wrong:[['tsun','pout','disdain','blank'],['deny','flick']],
  search:[['panic','fluster','scared','cry'],['startle']],
  star:[['wink','moved'],['agree'],'已经夹进手账啦！'],
  seen:[['wink','moved'],['sway'],'补档进度又多了一场！']
 })[action]
 pose(pick(a),pick(b));if(msg&&!collapsed)speak(msg)
}
function sync(){
 host.classList.toggle('mini',collapsed)
 host.classList.toggle('live',ready&&!still&&!failed)
 $('#power').innerHTML=still?'动态':'静态'
 $('#view').innerHTML=closeup?'半身':'特写'
 $('#power').disabled=failed
 $('#view').disabled=$('#poses').disabled=still||failed
 if(still||collapsed||failed)$('#poseMenu').hidden=true
 if(collapsed)$('#speech').hidden=true
}
function fallback(err){
 failed=still=true;ready=false;sync()
 $('#power').textContent='静态图'
 $('#power').title='WebGL 未能启动'
 console.warn('看板娘使用静态图',err)
}
function frame(now){
 if(failed)return
 requestAnimationFrame(frame)
 if(still||collapsed||document.hidden||now-last<33)return
 const dt=Math.min(.05,(now-last)/1000)
 last=now
 const t=now/1000,elapsed=(now-since)/1000
 if(elapsed>3.7&&track.id!=='normal'){track=makeTrack('normal',2,sample(track,elapsed));since=now}
 const p={...base,...sample(track,(now-since)/1000)}
 const blink=Math.sin(Math.min(1,(t%4.7)/.19)*Math.PI)**2
 p.leftEyeOpen*=1-blink;p.rightEyeOpen*=1-blink
 p.gazeX+=mx*.45;p.gazeY+=my*.38
 p.headX+=mx*6+Math.sin(t*.75)*2;p.headY+=my*4+Math.sin(t)*1.2
 p.breath=.5+Math.sin(t*1.95)*.46
 overlayMotion(p,sampleMotion(motion,(now-motionAt)/1000))
 Object.assign(engine.params,p)
 try{
  engine.render(dt)
  host.dataset.head=String(p.headX.toFixed(2))
 }catch(err){fallback(err)}
}
function camera(){
 if(!engine)return
 engine.setViewMode(closeup?'closeup':'half')
 engine.panX=0;engine.panY=closeup?2:0;engine.zoom=closeup?1.21:1.32
}
let started=false
export async function boot(){
 if(started||collapsed||still||document.hidden)return
 started=true
 try{
  const script=document.createElement('script')
  script.src='./vendor/live2dcubismcore.min.js'
  await new Promise((ok,no)=>{script.onload=ok;script.onerror=no;document.head.append(script)})
  const {CubismHybridEngine}=await import('./live2d/cubismRigEngine.js')
  engine=new CubismHybridEngine($('#character'))
  base={...engine.params}
  await engine.loadRig('./assets/cubism/cubism_rig_map.json')
  camera();engine.showMesh=false
  ready=true;sync();requestAnimationFrame(frame)
 }catch(err){fallback(err)}
}
export function mascot(){
 const group=(a,key)=>Object.entries(a).map(([id,t])=>`<button data-${key}="${id}">${t.label||t}</button>`).join('')
 host.innerHTML=`<div id="speech" hidden></div>
 <div id="poseMenu" hidden><b>表情 · ${Object.keys(names).length}</b><div>${group(names,'face')}</div><b>动作 · ${Object.keys(motions).length}</b><div>${group(motions,'move')}</div></div>
 <button id="pet" aria-label="点击小满听冷知识">${img('outfits/bust.webp','灰泽满')}<canvas id="character"></canvas></button>
 <div class="petbar"><button id="poses" title="表情和动作">${icon('face')}</button><button id="view"></button><button id="power"></button><button id="fold" aria-label="收起小满">${icon('down')}</button></div>`
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.id==='fold')collapsed=true
  if(b.id==='sayClose'){$('#speech').hidden=true;return}
  if(b.id==='pet'){
   if(collapsed){collapsed=false;boot()}
   else{
    const q=pick(db.quiz)
    speak(q.title+' '+q.answer,q.key);pose('smile','agree')
   }
  }
  if(b.id==='view'){closeup=!closeup;camera()}
  if(b.id==='power'){still=!still;boot()}
  if(b.id==='poses')$('#poseMenu').hidden=!$('#poseMenu').hidden
  if(b.dataset.face||b.dataset.move){pose(b.dataset.face,b.dataset.move);$('#poseMenu').hidden=true}
  sync()
 }
 window.addEventListener('pointermove',e=>{
  mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1
 })
 $('#character').addEventListener('webglcontextlost',()=>fallback('WebGL context lost'))
 mobileMq.addEventListener('change',e=>{if(e.matches){collapsed=true;sync()}})
 sync()
}


