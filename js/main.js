import {openPlayer} from './player.js'
import {flipCards} from './views/lexicon.js'
import {downloadPoster,record} from './achievements.js'
import {lottery} from './lottery.js'
import {init,db,get} from './data.js'
import {state,subscribe,load,restore,patch,item,validateBackup,exportBackup,restoreBackup} from './store.js'
import {icon,$,all,h,img,heading,dialog,copy,toast,hours} from './ui.js'
import {index,prepareSearch,search,related,more} from './search.js'
import {mascot,react,boot} from './live2d-mascot.js'
import {manquPet,manquReact,toggleManqu} from './manqu-pet.js'
import {home,draw,outfits} from './views/home.js'
import {catalog,filter,list} from './views/catalog.js'
import {quiz,play} from './views/quiz.js'
import {actions} from './cards.js'
import {stats} from './charts.js'
import {bindReader} from './views/year.js'
import {formatPage,compact} from './typography.js'
const readMonth=bindReader()

const pages={home:['home','首页'],events:['calendar','直播编年'],trivia:['book','冷知识'],clips:['film','切片库'],quiz:['quiz','绿冻测验'],stats:['stats','年度数据'],mine:['note','我的手账']}
const panel=$('#panel'),light=$('#light'),main=$('#main')
let name,arg,photos,pos,zoom=1
function theme(n){
 document.documentElement.dataset.theme=n
 $('#night').innerHTML=icon(n==='night'?'sun':'night')
 $('#night').title=n==='night'?'清新日间':'夜读模式'
}
function render(same=false){
 const active=({arc:'events',arcs:'events',year:'events',day:'events',books:'trivia',photos:'trivia',stories:'trivia',people:'trivia',lexicon:'trivia',songs:'clips',review:'quiz',share:'mine',
 item:({e:'events',c:'clips',t:'trivia',b:'trivia',g:'trivia',p:'trivia',l:'trivia',s:'clips',q:'quiz'})[arg[0]]})[name]||name
 all('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+active))
 $('nav .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
 const storyTitle=name==='lexicon'?'满语词典':name==='songs'?'满歌单':name==='stories'?'经典梗百科':name==='people'?'人物关系档案':name==='item'&&/^[gpls]/.test(arg)?get(arg)?.title:''
 document.title=compact(name==='year'?'年度回忆录':storyTitle||pages[active]?.[1]||'风纪手账')+'·灰泽满Hazel'+db.edition.year
 main.innerHTML=name==='home'?home():name==='stats'?heading('年度数据',`${new Set(db.events.map(e=>e.date)).size} 个开播日 · ${hours(db.events)} 小时已知录像 · 按快照统计`,10)+stats():name==='quiz'?quiz():catalog(name,arg,same)
 if(!main.innerHTML)main.innerHTML='<a href="#home">返回首页</a>'
 list(arg)
}
function route(){
 panel.close();light.close();$('#tip').hidden=true
 ;[name,arg='']=(location.hash.slice(1)||'home').split('/')
 manquReact('route')
 if(name==='year'){
  if(!$('.yearIndex'))render()
  readMonth(arg)
 }else{render();window.scrollTo(0,0)}
}
function sync(){
 if(['mine','arcs','arc','home'].includes(name)){render(true);return}
 if($('#filters')?.querySelector('[data-filter=status]')?.value){list(arg);return}
 all('[data-actions]').forEach(el=>el.outerHTML=actions(el.dataset.actions))
 all('.calendar a[href]').forEach(a=>{
  const date=a.hash.slice(5)
  a.textContent=db.events.filter(e=>e.date===date).every(e=>item(e.key).seen)?'✓':''
 })
}
function edit(k){
 const v=item(k)
 dialog('私人笔记',`<form id="notes"><p>${h(get(k).title)}</p>
 <label>标签<input name="tags" placeholder="二创素材、已切片" value="${h(v.tags)}"></label>
 <label>笔记<textarea name="note" placeholder="记下时间点、灵感或补档心得…">${h(v.note)}</textarea></label>
 <button class="primary">保存到本机</button></form>`)
 $('#notes').onsubmit=e=>{
  e.preventDefault()
  try{patch(k,Object.fromEntries(new FormData(e.target)));panel.close();toast('笔记已保存')}
  catch{toast('存储不可用，请检查浏览器空间')}
 }
}
function backup(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(exportBackup(),null,2)],{type:'application/json'}))
 a.download='Hazel-2026-'+new Date().toISOString().slice(0,10)+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function importBackup(file){
 try{
  if(file.size>10000000)throw Error('备份超过 10 MB')
  const data=validateBackup(JSON.parse(await file.text()))
  const info=data.stamps?'将同时恢复测验最高分与印章记录。':'旧版备份不含印章，保留本机最高分和印章记录。'
  dialog('恢复手账',`<p>导入 ${Object.keys(data.items).length} 条记录和 ${data.wrong.length} 道错题，将覆盖当前浏览器中的手账、错题与封面。${info}</p><button class="primary" id="restore">确认恢复</button>`)
  $('#restore').onclick=()=>{
   try{restoreBackup(data);panel.close();toast('已恢复备份')}
   catch{toast('恢复失败，请检查浏览器存储空间')}
  }
 }catch(err){toast('无法导入，请检查备份格式。原数据已保留。')}
}
function share(){
 const keys=Object.keys(state.items).filter(k=>state.items[k].selected&&'ecs'.includes(k[0]))
 if(!keys.length){toast('先点场次或切片卡片的「片单」按钮');return}
 const url=new URL(location.href)
 url.search=''
 url.hash='share/'+keys.join(',')
 dialog('分享精选片单',`<p>链接只包含 ${keys.length} 个条目编号。${['localhost','127.0.0.1'].includes(url.hostname)?'本机预览地址只能在本机使用，公开部署后可从线上站点分享。':''}</p><textarea readonly>${h(url.href)}</textarea><button id="copyLink" class="primary">复制链接</button> <a href="${h(url.hash)}">预览片单</a>`)
 $('#copyLink').onclick=()=>copy(url.href)
 if(navigator.share&&url.protocol==='https:'){
  const button=document.createElement('button')
  button.textContent='系统分享'
  button.onclick=async()=>{
   try{await navigator.share({title:'灰泽满Hazel·绿冻精选片单',url:url.href})}
   catch(err){if(err.name!=='AbortError')toast('系统分享不可用，请复制链接')}
  }
  $('#copyLink').after(button)
 }
}
function photo(i){
 pos=(i+photos.length)%photos.length;zoom=1
 const x=photos[pos]
 light.innerHTML=`<div class="row between"><b>${h(x.alt)}　${pos+1}/${photos.length}</b><button data-close aria-label="关闭图片">${icon('close')}</button></div>
 <div class="zoom">${img(x.src,x.alt,'',true)}</div><div class="row"><button data-slide="-1">上一张</button><button data-zoom="-.5">缩小</button><button data-zoom=".5">放大</button><button data-slide="1">下一张</button></div>`
 if(!light.open)light.showModal()
}
function magnify(d){
 zoom=Math.min(5,Math.max(1,zoom+d))
 const el=$('.zoom img')
 el.style.width=zoom*100+'%';el.style.height=zoom*100+'%'
}
function click(e){
 const el=e.target.closest('button,a')
 if(!el)return
 const d=el.dataset
 if(el.tagName==='A'&&el.hash?.startsWith('#')&&el.origin===location.origin){
  panel.close()
  if(el.hash===location.hash)route()
 }
 if(el.id==='night'){
  theme(document.documentElement.dataset.theme==='night'?'day':'night')
  localStorage.hazelTheme=document.documentElement.dataset.theme
 }
 if(el.id==='manquToggle'){
  el.disabled=true
  el.setAttribute('aria-busy','true')
  toggleManqu().then(on=>toast(on?'满区桌宠已出现，右键可看动作菜单':'满区桌宠已隐藏，点右上角可再召唤'))
   .catch(()=>toast('桌宠暂时加载失败，点击可重试'))
   .finally(()=>{el.disabled=false;el.removeAttribute('aria-busy')})
 }
 if(el.id==='find'||'query'in d)search(d.query||'')
 if('more'in d)more(el)
 if('related'in d)related(d.related)
 if('close'in d)el.closest('dialog').close()
 if('draw'in d)$('#daily').innerHTML=draw(true)
 if('outfits'in d)outfits()
 if('cover'in d){restore({...state,cover:+d.cover});panel.close();toast('封面已更新')}
 if('gallery'in d||'photo'in d||'style'in d){
  photos='gallery'in d?db.gallery:'photo'in d?db.images:db.styles
  photo(Number(d.gallery??d.photo??d.style))
 }
 if('slide'in d)photo(pos+Number(d.slide))
 if('zoom'in d)magnify(+d.zoom)
 if('preview'in d)openPlayer(d)
 if('lottery'in d)lottery(()=>{react('right');manquReact('lottery')})
 if('poster'in d)downloadPoster()
 if('flip'in d){flipCards('[data-flip="'+d.flip+'"]');record('lex')}
 if('allFlips'in d){flipCards('[data-flip]',d.allFlips==='1');if(d.allFlips==='1')record('lex')}
 if('page'in d||'category'in d)filter(el,arg)
 if('reset'in d){
  if(name==='events'&&arg){arg='';history.replaceState(null,'','#events')}
  render()
 }
 if('act'in d){
  const k=el.closest('[data-actions]').dataset.actions,p=d.act
  if(p==='note')return edit(k)
  const value=!item(k)[p]
  patch(k,{[p]:value})
  if(value&&['star','seen'].includes(p)){react(p==='seen'&&k[0]==='c'?'right':p);manquReact(p)}
  if(p==='selected')toast(value?'已加入分享片单':'已从片单移除')
 }
 if(el.matches('[data-test],[data-quit],[data-next],[data-score],[data-answer]')){
  play(el);render(true)
 }
 if('export'in d)backup()
 if('import'in d)$('#file').click()
 if('share'in d)share()
}
function bind(){
 document.addEventListener('click',e=>{try{click(e)}catch(err){if(err instanceof DOMException)toast('浏览器存储不足或不可用');else throw err}})
 document.addEventListener('input',e=>{
  const el=e.target
  if(el.id==='homeQuery'&&!e.isComposing){search(el.value);el.value=''}
  if(el.matches('[data-filter]'))filter(el,arg)
 })
 document.addEventListener('click',e=>{if(e.target.id==='homeQuery')search()})
 document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0]){importBackup(e.target.files[0]);e.target.value=''}})
 document.addEventListener('keydown',e=>{
  if(light.open){
   if(e.key==='ArrowLeft')photo(pos-1)
   if(e.key==='ArrowRight')photo(pos+1)
   return
  }
  if(e.target.matches('input,textarea,select'))return
  if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();search()}
 })
 for(const el of [panel,light])el.addEventListener('click',e=>{
  const r=el.getBoundingClientRect()
  if(e.target===el&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))el.close()
 })
 const tip=$('#tip')
 document.addEventListener('pointerover',e=>{
  const s=e.target.dataset?.tip
  tip.hidden=!s
  if(s){tip.textContent=s;tip.style.left=Math.max(5,Math.min(innerWidth-tip.offsetWidth-10,e.clientX+10))+'px';tip.style.top=Math.max(5,e.clientY-tip.offsetHeight-16)+'px'}
 })
 window.addEventListener('scroll',()=>tip.hidden=true,true)
 window.addEventListener('hashchange',route)
 document.addEventListener('error',e=>{
  const t=e.target
  if(!(t instanceof HTMLImageElement))return
  const raw=t.getAttribute('src')||''
  if(!raw.startsWith('./assets/'))return
  const tries=Number(t.dataset.retry||0)
  if(tries>=2)return
  t.dataset.retry=String(tries+1)
  const base=raw.split('?')[0]
  setTimeout(()=>{if(t.isConnected)t.src=base+'?r='+(tries+1)},tries?900:300)
 },true)
}
try{
 formatPage(document.body)
 await init();index()
 $('.brand').title=db.edition.year+'年风纪手账'
 $('#asOf').textContent=db.edition.asOf
 try{load()}catch{toast('当前浏览器无法读取已存手账')}
 $('nav').innerHTML=Object.entries(pages).map(([key,[i,t]])=>`<a href="#${key}">${icon(i)}${t}</a>`).join('')
 $('#find').innerHTML=icon('search')
 theme(document.documentElement.dataset.theme)
 bind();route();subscribe(sync);mascot()
 if(globalThis.isSecureContext&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(()=>{})
 }
 // Defer optional work until the first view is on screen. User actions can start it earlier.
 const idle=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:1400}):setTimeout(fn,100)
 requestAnimationFrame(()=>requestAnimationFrame(()=>idle(prepareSearch)))
 function startDecorations(){
  if(document.hidden){
   document.addEventListener('visibilitychange',startDecorations,{once:true})
   return
  }
  boot()
  Promise.resolve(manquPet()).catch(err=>console.warn('桌宠可手动重试',err))
 }
 const cover=$('.heroFigure')
 if(cover?.decode)cover.decode().catch(()=>{}).then(()=>idle(startDecorations))
 else idle(startDecorations)
}catch(err){
 main.textContent=location.protocol==='file:'?'请通过start-local.cmd启动本地手账。':'手账加载失败，请刷新页面重试。'+err.message
 console.error(err)
}


