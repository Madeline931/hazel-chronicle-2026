import {record} from './achievements.js'
// Manqu (满区) v3 HD Remaster web companion — pure ES module, zero external deps.
const CELL_WIDTH = 192
const CELL_HEIGHT = 208
const COLUMNS = 8
const V2_ROWS = 11
const FALLBACK_DURATION = 140
const DIRECTION_COUNT = 16
const ANGLE_STEP = (Math.PI * 2) / DIRECTION_COUNT
const LOOK_RADIUS = 520
const LOOK_DEADZONE = 36
const DRAG_FRAME_MS = 90
const TRANSIENT_HOLD_MS = 450
const WANDER_MIN_WAIT = 18000
const WANDER_MAX_WAIT = 36000
const WANDER_SPEED = 42
const DOZE_AFTER_MS = 45000
const CANVAS_PAD_TOP = 54
const CANVAS_LOGICAL_H = CELL_HEIGHT + CANVAS_PAD_TOP
const PET_HEIGHT = 120
const PET_WIDTH = Math.round(PET_HEIGHT * (CELL_WIDTH / CELL_HEIGHT))
const ACTOR_HEIGHT = Math.round(PET_HEIGHT * (CANVAS_LOGICAL_H / CELL_HEIGHT))

const STORE_VISIBLE = 'hazel.manqu.visible'
const STORE_LVDONG = 'hazel.manqu.lvdong'
const STORE_POS = 'hazel.manqu.pos'

const STATE_DEFINITIONS = [
 ['idle', 0, 6, [340, 220, 100, 120, 100, 340], null],
 ['running-right', 1, 4, [115, 115, 130, 120], [0, 1, 2, 3]],
 ['running-left', 2, 4, [115, 115, 130, 120], [0, 1, 2, 3]],
 ['waving', 3, 4, [130, 150, 260, 180], null],
 ['jumping', 4, 5, [130, 130, 140, 130, 260], null],
 ['failed', 5, 8, [140, 140, 140, 140, 140, 140, 140, 240], null],
 ['waiting', 6, 6, [150, 150, 150, 150, 150, 260], null],
 ['running', 7, 6, [120, 120, 120, 120, 120, 220], null],
 ['review', 8, 4, [180, 180, 180, 260], [3, 5, 2, 0]],
 ['look-a', 9, 8, null, null],
 ['look-b', 10, 8, null, null],
]
const STATES = STATE_DEFINITIONS.map(([id, row, defaultFrames, durations, customFrames]) => ({
 id, row, defaultFrames, durations: durations || null, customFrames: customFrames || null
}))
const STATE_BY_ID = new Map(STATES.map(s => [s.id, s]))
const stateById = id => STATE_BY_ID.get(id) || STATES[0]

let api = null

function loadImg(src){
 return new Promise(resolve => {
  const im = new Image()
  im.decoding = 'async'
  im.onload = () => resolve(im)
  im.onerror = () => resolve(null)
  im.src = src
 })
}

function detectPopulatedFrames(img){
 try{
  const cv = document.createElement('canvas')
  cv.width = img.naturalWidth || img.width
  cv.height = img.naturalHeight || img.height
  const ctx = cv.getContext('2d', {willReadFrequently: true})
  if(!ctx || !cv.width || !cv.height)return {rows: V2_ROWS, cols: COLUMNS, populatedByRow: null}
  ctx.drawImage(img, 0, 0)
  const data = ctx.getImageData(0, 0, cv.width, cv.height).data
  const rows = Math.min(V2_ROWS, Math.floor(cv.height / CELL_HEIGHT))
  const cols = Math.min(COLUMNS, Math.floor(cv.width / CELL_WIDTH))
  const stride = cv.width * 4
  const populatedByRow = Array.from({length: rows}, (_, r) => {
   const frames = []
   for(let c = 0; c < cols; c++){
    const left = c * CELL_WIDTH, top = r * CELL_HEIGHT
    let found = false
    for(let y = top; y < top + CELL_HEIGHT && !found; y += 4){
     const rowOff = y * stride
     for(let x = left; x < left + CELL_WIDTH; x += 4){
      if((data[rowOff + x * 4 + 3] || 0) > 8){found = true; break}
     }
    }
    if(found)frames.push(c)
   }
   return frames
  })
  return {rows, cols, populatedByRow}
 }catch{
  return {rows: V2_ROWS, cols: COLUMNS, populatedByRow: null}
 }
}

function frameIndexesFor(st, meta){
 if(!st || !meta || st.row < 0 || st.row >= meta.rows)return []
 if(Array.isArray(st.customFrames) && st.customFrames.length)return st.customFrames.filter(c => c >= 0 && c < meta.cols)
 const det = meta.populatedByRow?.[st.row]
 if(Array.isArray(det) && det.length)return det
 return Array.from({length: Math.min(st.defaultFrames, meta.cols)}, (_, i) => i)
}

function durationFor(st, pos){
 if(!Array.isArray(st?.durations) || !st.durations.length)return FALLBACK_DURATION
 return st.durations[Math.max(0, Math.min(pos, st.durations.length - 1))] || FALLBACK_DURATION
}

function directionFor(dx, dy){
 if(!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0))return {index: 0, row: 9, frame: 0}
 const angle = Math.atan2(dx, -dy)
 let index = ((Math.round(angle / ANGLE_STEP) % DIRECTION_COUNT) + DIRECTION_COUNT) % DIRECTION_COUNT
 if(index === 8)index = dx >= 0 ? 7 : 9
 return {index, row: index < COLUMNS ? 9 : 10, frame: index % COLUMNS}
}

const pageLines={
 'item/gtaihang':'是háng，记住了吗？',
 'item/gqingming':'这一页别忘了对照时间线。',
 'item/geve':'抽中2%的那一晚！',
 lexicon:'先猜一遍，再翻卡。',
 songs:'耳机分你一只。',
 quiz:'抢答之前再想一秒！',
 year:'从哪一个月读起？'
}
export function manquReact(action){
 api?.react(action)
}

let loading
function defaultVisible(){
 try{
  const saved=localStorage.getItem(STORE_VISIBLE)
  if(saved==='0'||saved==='1')return saved==='1'
 }catch{}
 return !matchMedia('(max-width:760px)').matches
}
export async function toggleManqu(){
 if(api)return api.toggleVisible()
 await manquPet(true)
 try{localStorage.setItem(STORE_VISIBLE,'1')}catch{}
 return true
}

export function manquVisible(){
 return api ? api.isVisible() : false
}

export function manquPet(requested=false){
 if(api||(!requested&&!defaultVisible()))return
 if(!loading)loading=createPet().finally(()=>{loading=null})
 return loading
}

async function createPet(){
 const [spriteImg, lvdongImg, lvdongSleepImg, winkImg, anchors] = await Promise.all([
  loadImg('./assets/manqu/spritesheet.webp'),
  loadImg('./assets/manqu/lvdong_cutout.webp'),
  loadImg('./assets/manqu/lvdong_sleep_cutout.webp'),
  loadImg('./assets/manqu/manqu_wink.webp'),
  fetch('./assets/manqu/lvdong_anchors.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
 ])
 if(!spriteImg)throw Error('满区桌宠贴图未能加载')
 const meta = detectPopulatedFrames(spriteImg)
 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
 let visible = true

 let lvdongActive = true
 try{
  const saved = localStorage.getItem(STORE_LVDONG)
  if(saved === '0')lvdongActive = false
  else if(saved === '1')lvdongActive = true
 }catch{}

 const stage = document.createElement('div')
 stage.id = 'manquStage'
 stage.setAttribute('aria-label', '满区桌宠')
 document.body.appendChild(stage)

 const actor = document.createElement('div')
 actor.id = 'manquActor'
 actor.style.width = PET_WIDTH + 'px'
 actor.style.height = ACTOR_HEIGHT + 'px'
 actor.title = '满区Manqu：左键打招呼·双击Wink·右键菜单·Shift+左键绿冻·Ctrl+左键流汗·按住拖拽'

 const dpr = Math.min(window.devicePixelRatio || 1, 3)
 const padTopPx = CANVAS_PAD_TOP * dpr
 const manqH = CELL_HEIGHT * dpr

 const canvas = document.createElement('canvas')
 canvas.width = CELL_WIDTH * dpr
 canvas.height = CANVAS_LOGICAL_H * dpr
 canvas.style.width = PET_WIDTH + 'px'
 canvas.style.height = ACTOR_HEIGHT + 'px'
 actor.appendChild(canvas)

 const menu = document.createElement('div')
 menu.id = 'manquMenu'
 menu.hidden = true
 const bubble=document.createElement('button')
 bubble.id='mqBubble'
 bubble.hidden=true
 bubble.onclick=()=>{bubble.hidden=true}
 bubble.title='关闭这条气泡'
 stage.append(actor,menu,bubble)
 let talk=true,fade
 try{talk=localStorage.getItem('hazel.manqu.talk')!=='0'}catch{}
 function say(text){
  if(!text||!talk||!visible||!menu.hidden||document.querySelector('#speech:not([hidden])'))return
  clearTimeout(fade)
  const r=actor.getBoundingClientRect()
  bubble.textContent=text+' ×'
  bubble.hidden=false
  bubble.style.opacity='1'
  bubble.style.left=Math.max(8,Math.min(innerWidth-bubble.offsetWidth-12,r.left))+'px'
  bubble.style.top=Math.max(8,r.top-bubble.offsetHeight-8)+'px'
  fade=setTimeout(()=>{bubble.style.opacity='0';fade=setTimeout(()=>bubble.hidden=true,330)},3300)
 }
 function sayPage(){
  const key=location.hash.slice(1)
  bubble.hidden=true
  say(pageLines[key]||pageLines[key.split('/')[0]])
 }

 const ctx = canvas.getContext('2d')
 if(ctx){ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'}

 let posX = 18, posY = 0
 try{
  const saved = JSON.parse(localStorage.getItem(STORE_POS) || 'null')
  if(saved && Number.isFinite(saved.x))posX = saved.x
 }catch{}

 let dragActive = false, dragMoved = false, dragStartX = 0, dragStartY = 0, dragOriginX = 0, dragOriginY = 0, dragLastX = 0
 let dragDir = 'running-right', lastDragFrameAt = 0, dragFrameIdx = 0, dragTiltDeg = 0
 let dropRaf = 0, wanderRaf = 0, wanderTimer = 0, wanderActive = false, wanderTargetX = 0, wanderLastAt = 0
 let animTimer = 0, animStateId = 'idle', animPos = 0
 let transientState = null, transientNext = null, transientIdx = 0
 let lookDir = null, isDozing = false, dozeTimer = 0, bounceTimer = 0
 let petStrokeCount = 0, petLastDir = 0, petLastX = 0, petLastAt = 0, pettingUntil = 0
 let sweatStartAt = 0, sweatUntil = 0, winkStartAt = 0, winkUntil = 0
 let lvdongStartAt = performance.now() - 500, lvdongHappyUntil = 0, lvdongDismissUntil = 0
 let lvdongCurX = null, lvdongCurY = null, lastNoteAt = 0
 let fxRaf = 0, fxParticles = [], lastDrawnRow = 0, lastDrawnCol = 0

 function maxTrackX(){
  // Keep clear of the right-hand Live2D mascot dock on desktop
  const mascotEl = document.getElementById('mascot')
  const rightPad = mascotEl ? Math.max(90, mascotEl.offsetWidth + 24) : 90
  return Math.max(12, window.innerWidth - PET_WIDTH - rightPad)
 }

 function clampX(x){return Math.max(8, Math.min(maxTrackX(), x))}
 function clampY(y){return Math.max(-(window.innerHeight - ACTOR_HEIGHT - 64), Math.min(0, y))}

 function applyPos(x, y = posY, direct = false){
  posX = clampX(x)
  posY = clampY(y)
  actor.dataset.direct = direct ? '1' : '0'
  actor.style.transform = `translate3d(${Math.round(posX)}px, ${Math.round(posY)}px, 0) rotate(${dragActive ? dragTiltDeg.toFixed(1) : 0}deg)`
  if(!direct && posY === 0){
   try{localStorage.setItem(STORE_POS, JSON.stringify({x: Math.round(posX)}))}catch{}
  }
 }

 function triggerSquashBounce(){
  if(reducedMotion)return
  clearTimeout(bounceTimer)
  canvas.style.transform = 'scale(1.1, 0.88)'
  bounceTimer = setTimeout(() => {
   canvas.style.transform = 'scale(0.95, 1.05)'
   bounceTimer = setTimeout(() => {canvas.style.transform = 'scale(1, 1)'}, 120)
  }, 90)
 }

 function spawnParticles(kind, count = 3, opts = null){
  if(reducedMotion)return
  const now = performance.now()
  for(let i = 0; i < count; i++){
   const baseX = opts && Number.isFinite(opts.x) ? opts.x : canvas.width * (0.24 + Math.random() * 0.52)
   const baseY = opts && Number.isFinite(opts.y) ? opts.y : padTopPx + manqH * (0.12 + Math.random() * 0.22)
   const vx = opts && Number.isFinite(opts.vx) ? opts.vx + (Math.random() - 0.5) * 18 : (Math.random() - 0.5) * 58
   const vy = opts && Number.isFinite(opts.vy) ? opts.vy + (Math.random() - 0.5) * 12 : (-54 - Math.random() * 38)
   const size = opts && Number.isFinite(opts.size) ? opts.size : (22 + Math.random() * 10) * dpr
   fxParticles.push({
    kind,
    glyph: kind === 'note' ? (i % 2 === 0 ? '♪' : '♫') : null,
    x: baseX + (opts ? (Math.random() - 0.5) * 26 * dpr : 0),
    y: baseY + (opts ? (Math.random() - 0.5) * 18 * dpr : 0),
    vx, vy,
    born: now + i * 110,
    life: opts && Number.isFinite(opts.life) ? opts.life : (1100 + Math.random() * 380),
    size
   })
  }
  ensureFxLoop()
 }

 function drawHeart(c, x, y, s, alpha, fill = '#ff5c93', stroke = '#ffffff'){
  c.save(); c.globalAlpha = alpha; c.fillStyle = fill; c.strokeStyle = stroke; c.lineWidth = 2.2 * dpr
  c.beginPath()
  c.moveTo(x, y + s * 0.35)
  c.bezierCurveTo(x - s * 0.6, y - s * 0.2, x - s * 0.55, y - s * 0.75, x, y - s * 0.35)
  c.bezierCurveTo(x + s * 0.55, y - s * 0.75, x + s * 0.6, y - s * 0.2, x, y + s * 0.35)
  c.stroke(); c.fill(); c.restore()
 }

 function drawStar(c, x, y, s, alpha){
  c.save(); c.globalAlpha = alpha; c.fillStyle = '#ffd166'; c.strokeStyle = 'rgba(15,23,42,.75)'; c.lineWidth = 1.8 * dpr
  c.beginPath()
  for(let i = 0; i < 4; i++){
   const a = (i * Math.PI) / 2
   c.lineTo(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62)
   c.lineTo(x + Math.cos(a + Math.PI / 4) * s * 0.22, y + Math.sin(a + Math.PI / 4) * s * 0.22)
  }
  c.closePath(); c.stroke(); c.fill(); c.restore()
 }

 function drawSweat(c, x, y, s, alpha){
  c.save(); c.globalAlpha = alpha
  const g = c.createLinearGradient(x, y - s * 0.7, x, y + s * 0.6)
  g.addColorStop(0, '#bae6fd'); g.addColorStop(0.55, '#7dd3fc'); g.addColorStop(1, '#38bdf8')
  c.fillStyle = g; c.strokeStyle = '#2d68b2'; c.lineWidth = 2.6 * dpr; c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(x, y - s * 0.72)
  c.bezierCurveTo(x + s * 0.48, y - s * 0.08, x + s * 0.54, y + s * 0.52, x, y + s * 0.60)
  c.bezierCurveTo(x - s * 0.54, y + s * 0.52, x - s * 0.48, y - s * 0.08, x, y - s * 0.72)
  c.closePath(); c.fill(); c.stroke()
  c.fillStyle = 'rgba(224,247,255,.85)'
  c.beginPath(); c.ellipse(x + s * 0.08, y + s * 0.16, s * 0.09, s * 0.16, 0.1, 0, Math.PI * 2); c.fill()
  c.restore()
 }

 function drawNote(c, x, y, s, alpha, glyph = '♪'){
  c.save(); c.globalAlpha = alpha
  c.font = 'bold ' + Math.round(s * 1.35) + 'px system-ui,sans-serif'
  c.textAlign = 'center'; c.textBaseline = 'middle'
  const night = document.documentElement.dataset.theme === 'night'
  c.strokeStyle = night ? 'rgba(24,24,27,.85)' : 'rgba(255,255,255,.85)'
  c.lineWidth = 3.2 * dpr; c.strokeText(glyph, x, y)
  c.fillStyle = night ? '#85e2a4' : '#18181b'; c.fillText(glyph, x, y)
  c.restore()
 }

 function drawSleepBubble(c, ox, oy, L, ang, lw){
  c.save(); c.translate(ox, oy); c.rotate(ang)
  const trace = () => {
   c.beginPath(); c.moveTo(0, 0)
   c.bezierCurveTo(L * 0.26, -L * 0.12, L * 0.42, -L * 0.44, L * 0.70, -L * 0.38)
   c.bezierCurveTo(L * 0.95, -L * 0.33, L * 1.04, -L * 0.16, L * 1.04, 0)
   c.bezierCurveTo(L * 1.04, L * 0.16, L * 0.95, L * 0.33, L * 0.70, L * 0.38)
   c.bezierCurveTo(L * 0.42, L * 0.44, L * 0.26, L * 0.12, 0, 0)
   c.closePath()
  }
  const bg = c.createRadialGradient(L * 0.56, -L * 0.14, L * 0.06, L * 0.66, 0, L * 0.54)
  bg.addColorStop(0, 'rgba(224,242,254,.72)'); bg.addColorStop(0.55, 'rgba(147,197,253,.58)'); bg.addColorStop(1, 'rgba(96,165,250,.52)')
  c.lineJoin = 'round'; c.lineCap = 'round'
  trace(); c.fillStyle = bg; c.fill()
  c.strokeStyle = 'rgba(96,165,250,.82)'; c.lineWidth = lw + 1.4 * dpr; c.stroke()
  trace(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = lw; c.stroke()
  c.fillStyle = 'rgba(255,255,255,.9)'
  c.beginPath(); c.ellipse(L * 0.64, -L * 0.16, L * 0.13, L * 0.08, -0.2, 0, Math.PI * 2); c.fill()
  c.restore()
 }

 function drawActionProps(now){
  if(!ctx || reducedMotion)return
  const t = now / 1000
  const isSleepingNow = visible && isDozing && !dragActive && !transientState && sweatUntil <= now && winkUntil <= now
  if(isSleepingNow){
   const pulse = 0.5 + 0.5 * Math.sin(t * 2.2)
   drawSleepBubble(ctx, 106 * dpr, padTopPx + 132 * dpr, (32 + 20 * pulse) * dpr, 0.28, 2.0 * dpr)
  }
  if((lvdongActive || lvdongDismissUntil > now) && lvdongImg){
   const key = lastDrawnRow + ':' + lastDrawnCol
   const isWinkingNow = winkUntil > now && !dragActive && !transientState && winkImg
   const [rawX, rawY, rawTilt] = isWinkingNow ? [103.5, 34, 0.1484] : (anchors[key] || anchors[lastDrawnRow + ':0'] || [97.2, 33, 0])
   const targetX = (rawX / CELL_WIDTH) * canvas.width
   const targetY = padTopPx + (rawY / CELL_HEIGHT) * manqH + 7 * dpr
   if(lvdongCurX === null || Math.hypot(targetX - lvdongCurX, targetY - lvdongCurY) > 70 * dpr){
    lvdongCurX = targetX; lvdongCurY = targetY
   }else{
    lvdongCurX += (targetX - lvdongCurX) * 0.44
    lvdongCurY += (targetY - lvdongCurY) * 0.44
   }
   let popScale = 1, alpha = 1
   if(!lvdongActive && lvdongDismissUntil > now){
    const k = Math.max(0, (lvdongDismissUntil - now) / 320)
    popScale = 0.55 + 0.45 * k; alpha = k
   }else{
    const el = Math.max(0, now - lvdongStartAt)
    if(el < 260){
     const k = el / 260
     popScale = 0.35 + 0.65 * (1 + Math.sin(k * Math.PI) * 0.22 * (1 - k))
    }
   }
   const wobbleFreq = (dragActive || wanderActive) ? 9.5 : (isDozing ? 2.2 : 4.8)
   const wobbleAmp = (dragActive || wanderActive) ? 0.065 : (isDozing ? 0.022 : 0.038)
   const wobble = Math.sin(t * wobbleFreq)
   const poseScale = (lastDrawnRow === 1 || lastDrawnRow === 2) ? ((lastDrawnCol === 2 || lastDrawnCol === 6) ? 0.78 : 0.88) : 1.0
   const targetW = 54 * poseScale * dpr
   const targetH = targetW * (lvdongImg.naturalHeight / Math.max(1, lvdongImg.naturalWidth))
   const tiltRad = (rawTilt || 0) + (dragActive ? dragTiltDeg * 0.012 : 0)

   ctx.save()
   ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
   ctx.translate(lvdongCurX, lvdongCurY)
   if(tiltRad)ctx.rotate(tiltRad)
   ctx.scale(popScale * (1 + wobble * wobbleAmp), popScale * (1 - wobble * wobbleAmp * 1.15))
   const lvSprite = (isSleepingNow && lvdongActive && lvdongSleepImg) ? lvdongSleepImg : lvdongImg
   ctx.drawImage(lvSprite, -targetW / 2, -targetH + 3 * dpr, targetW, targetH)
   if(isSleepingNow && lvdongActive){
    const lPulse = 0.5 + 0.5 * Math.sin(t * 2.2 - 0.55)
    drawSleepBubble(ctx, targetW * 0.07, -targetH * 0.25 + 3 * dpr, (12.5 + 7.5 * lPulse) * dpr, 0.20, 1.2 * dpr)
   }
   if(sweatUntil > now && !dragActive && lvdongActive){
    const slideS = Math.min(1, Math.max(0, now - sweatStartAt) / 1000)
    const remS = Math.max(0, sweatUntil - now)
    const sAlpha = remS < 380 ? remS / 380 : 1
    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * sAlpha))
    ctx.translate(targetW * 0.34, -targetH * 0.62 + slideS * 5 * dpr)
    ctx.rotate(0.18)
    drawSweat(ctx, 0, 0, 18 * dpr, 1)
    ctx.restore()
   }
   ctx.restore()
  }
  if(sweatUntil > now && !dragActive){
   const slide = Math.min(1, Math.max(0, now - sweatStartAt) / 1000)
   const rem = Math.max(0, sweatUntil - now)
   const dropAlpha = rem < 380 ? rem / 380 : 1
   ctx.save(); ctx.translate(136 * dpr, padTopPx + (52 + slide * 8) * dpr); ctx.rotate(0.16)
   drawSweat(ctx, 0, 0, 42 * dpr, dropAlpha); ctx.restore()
  }
  if(winkUntil > now && !dragActive && !transientState){
   const remW = Math.max(0, winkUntil - now)
   const wig = Math.sin(t * 14) * 1.4 * dpr
   ctx.save(); ctx.globalAlpha = remW < 320 ? remW / 320 : 1
   ctx.strokeStyle = 'rgba(44,36,32,.85)'; ctx.lineWidth = 1.9 * dpr; ctx.lineCap = 'round'
   ctx.beginPath(); ctx.arc(54 * dpr + wig, padTopPx + 178 * dpr, 8.5 * dpr, 2.25, 3.45); ctx.stroke()
   ctx.beginPath(); ctx.arc(48 * dpr + wig, padTopPx + 182 * dpr, 8.5 * dpr, 2.35, 3.35); ctx.stroke()
   ctx.restore()
  }
  if(fxParticles.length){
   const alive = []
   for(const p of fxParticles){
    if(now < p.born){alive.push(p); continue}
    const age = now - p.born
    if(age >= p.life)continue
    const k = age / p.life
    const px = p.x + p.vx * (age / 1000) * dpr
    const py = p.y + p.vy * (age / 1000) * dpr
    const alpha = k < 0.18 ? k / 0.18 : 1 - (k - 0.18) / 0.82
    if(p.kind === 'heart')drawHeart(ctx, px, py, p.size, alpha)
    else if(p.kind === 'winkHeart')drawHeart(ctx, px, py, p.size, alpha, '#8a95a6', '#3e4652')
    else if(p.kind === 'star')drawStar(ctx, px, py, p.size, alpha)
    else if(p.kind === 'note')drawNote(ctx, px, py, p.size, alpha, p.glyph || '♪')
    else drawSweat(ctx, px, py, p.size, alpha)
    alive.push(p)
   }
   fxParticles = alive
  }
 }

 function ensureFxLoop(){
  if(fxRaf || reducedMotion || !visible || document.hidden)return
  const step = now => {
   fxRaf = 0
   if(!visible || document.hidden)return
   const needs = fxParticles.length || lvdongActive || lvdongDismissUntil > now || sweatUntil > now || winkUntil > now || (isDozing && !dragActive && !transientState)
   drawCell(lastDrawnRow, lastDrawnCol, true)
   if(needs)fxRaf = requestAnimationFrame(step)
  }
  fxRaf = requestAnimationFrame(step)
 }

 function drawCell(row, col, fromFx = false){
  if(!ctx)return
  lastDrawnRow = row; lastDrawnCol = col
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if(winkUntil > performance.now() && !dragActive && !transientState && winkImg){
   ctx.drawImage(winkImg, 0, 0, CELL_WIDTH, CELL_HEIGHT, 0, padTopPx, canvas.width, manqH)
  }else{
   ctx.drawImage(spriteImg, col * CELL_WIDTH, row * CELL_HEIGHT, CELL_WIDTH, CELL_HEIGHT, 0, padTopPx, canvas.width, manqH)
  }
  drawActionProps(performance.now())
  if(!fromFx)ensureFxLoop()
 }

 function resetIdleTimer(){
  clearTimeout(dozeTimer)
  if(isDozing){isDozing = false; tickAnimation(true)}
  if(!visible || reducedMotion)return
  dozeTimer = setTimeout(() => {
   if(!visible || dragActive || transientState)return
   wanderActive = false; stopWanderRaf(); lookDir = null; isDozing = true; tickAnimation(true)
  }, DOZE_AFTER_MS)
 }

 function stopWanderRaf(){if(wanderRaf){cancelAnimationFrame(wanderRaf); wanderRaf = 0}}
 function stopDropRaf(){if(dropRaf){cancelAnimationFrame(dropRaf); dropRaf = 0}}

 function stepWanderRaf(now){
  wanderRaf = 0
  if(!visible || !wanderActive || isDozing || sweatUntil > now || winkUntil > now || dragActive || transientState || document.hidden){
   wanderActive = false; actor.dataset.direct = '0'; return
  }
  const dt = Math.min(0.05, Math.max(0.001, (now - wanderLastAt) / 1000))
  wanderLastAt = now
  const delta = wanderTargetX - posX, step = WANDER_SPEED * dt
  if(Math.abs(delta) <= step){
   applyPos(wanderTargetX, 0, false); wanderActive = false; scheduleWander(); tickAnimation(true); return
  }
  applyPos(posX + (delta >= 0 ? step : -step), 0, true)
  wanderRaf = requestAnimationFrame(stepWanderRaf)
 }

 function scheduleWander(){
  clearTimeout(wanderTimer)
  if(!visible || reducedMotion)return
  const wait = WANDER_MIN_WAIT + Math.random() * (WANDER_MAX_WAIT - WANDER_MIN_WAIT)
  wanderTimer = setTimeout(() => {
   const now = performance.now()
   if(!visible || isDozing || sweatUntil > now || winkUntil > now || dragActive || transientState || document.hidden){scheduleWander(); return}
   const maxX = maxTrackX()
   if(maxX < 80){scheduleWander(); return}
   wanderTargetX = Math.max(12, Math.random() * maxX)
   if(Math.abs(wanderTargetX - posX) < 36){scheduleWander(); return}
   wanderActive = true; wanderLastAt = now; lookDir = null
   stopWanderRaf(); wanderRaf = requestAnimationFrame(stepWanderRaf); tickAnimation(true)
  }, wait)
 }

 function tickAnimation(reset = false){
  clearTimeout(animTimer)
  if(!visible || document.hidden){drawCell(0, 0); return}
  const now = performance.now()
  if(isDozing && !dragActive && !transientState && sweatUntil <= now && winkUntil <= now){drawCell(0, 3); return}
  if(sweatUntil > now && !dragActive && !transientState){drawCell(0, 1); animTimer = setTimeout(() => tickAnimation(true), 160); return}
  if(winkUntil > now && !dragActive && !transientState){drawCell(0, 0); animTimer = setTimeout(() => tickAnimation(true), 160); return}
  if(lvdongHappyUntil > now && !dragActive && !transientState){drawCell(8, 1); animTimer = setTimeout(() => tickAnimation(true), 160); return}
  if(pettingUntil > now && !dragActive && !transientState){drawCell(0, 1); animTimer = setTimeout(() => tickAnimation(true), 120); return}
  if(dragActive){
   const st = stateById(dragDir), frames = frameIndexesFor(st, meta)
   drawCell(st.row, frames[dragFrameIdx % Math.max(1, frames.length)] ?? 0); return
  }
  if(wanderActive){
   const dirId = wanderTargetX >= posX ? 'running-right' : 'running-left'
   const st = stateById(dirId), frames = frameIndexesFor(st, meta)
   if(animStateId !== dirId || reset){animStateId = dirId; animPos = 0}
   drawCell(st.row, frames[animPos % Math.max(1, frames.length)] ?? 0)
   if(now - lastNoteAt > 1500 && Math.random() < 0.65){lastNoteAt = now; spawnParticles('note', 3)}
   const dur = durationFor(st, animPos); animPos = (animPos + 1) % Math.max(1, frames.length)
   animTimer = setTimeout(() => tickAnimation(false), dur); return
  }
  if(transientState){
   const st = stateById(transientState), frames = frameIndexesFor(st, meta)
   if(transientIdx < frames.length){
    drawCell(st.row, frames[transientIdx])
    const dur = durationFor(st, transientIdx); transientIdx += 1
    animTimer = setTimeout(() => tickAnimation(false), dur)
   }else{
    drawCell(st.row, frames[Math.max(0, frames.length - 1)] ?? 0)
    animTimer = setTimeout(() => {
     if(transientNext){transientState = transientNext; transientNext = null; transientIdx = 0}
     else{transientState = null; transientIdx = 0}
     tickAnimation(true)
    }, TRANSIENT_HOLD_MS)
   }
   return
  }
  if(lookDir && !reducedMotion){drawCell(lookDir.row, lookDir.frame); return}
  const st = stateById('idle'), frames = frameIndexesFor(st, meta)
  if(!frames.length)return
  if(reducedMotion){drawCell(st.row, frames[0]); return}
  if(animStateId !== 'idle' || reset){animStateId = 'idle'; animPos = 0}
  drawCell(st.row, frames[animPos % frames.length] ?? 0)
  const dur = durationFor(st, animPos); animPos = (animPos + 1) % frames.length
  animTimer = setTimeout(() => tickAnimation(false), dur)
 }

 function playOnce(id, nextId = null){
  if(!visible || reducedMotion)return
  resetIdleTimer(); wanderActive = false; stopWanderRaf(); lookDir = null; sweatUntil = 0; winkUntil = 0
  transientState = id; transientNext = nextId; transientIdx = 0; tickAnimation(true)
 }

 function triggerSweat(){
  const now = performance.now()
  resetIdleTimer(); wanderActive = false; stopWanderRaf(); lookDir = null; transientState = null; transientNext = null; winkUntil = 0
  sweatStartAt = now; sweatUntil = now + 2400; tickAnimation(true)
 }

 function triggerWink(){
  const now = performance.now()
  resetIdleTimer(); wanderActive = false; stopWanderRaf(); lookDir = null; transientState = null; transientNext = null; sweatUntil = 0
  winkStartAt = now; winkUntil = now + 2400
  for(const sp of [{x:.16,y:.24,vx:-14,vy:-38,sz:24},{x:.84,y:.20,vx:16,vy:-42,sz:27},{x:.26,y:.12,vx:-8,vy:-46,sz:18},{x:.76,y:.34,vx:18,vy:-32,sz:20}]){
   spawnParticles('winkHeart', 1, {x: canvas.width * sp.x, y: padTopPx + manqH * sp.y, vx: sp.vx, vy: sp.vy, life: 1450, size: sp.sz * dpr})
  }
  triggerSquashBounce(); tickAnimation(true)
 }

 function toggleLvdong(){
  const now = performance.now()
  resetIdleTimer()
  lvdongActive = !lvdongActive
  try{localStorage.setItem(STORE_LVDONG, lvdongActive ? '1' : '0')}catch{}
  if(lvdongActive){
   record('jelly')
   lvdongStartAt = now; lvdongDismissUntil = 0; lvdongHappyUntil = now + 950; lvdongCurX = null; lvdongCurY = null
   spawnParticles('heart', 4); spawnParticles('star', 3)
  }else{
   lvdongHappyUntil = 0; lvdongDismissUntil = now + 320
  }
  triggerSquashBounce(); tickAnimation(true)
 }

 function startManualWander(){
  if(!visible || dragActive || reducedMotion)return
  const maxX = maxTrackX()
  if(maxX < 60)return
  record('walk')
  resetIdleTimer(); sweatUntil = 0; winkUntil = 0; transientState = null; lookDir = null
  const goLeft = posX > maxX * 0.5
  wanderTargetX = goLeft ? Math.max(12, Math.random() * maxX * 0.35) : Math.min(maxX - 8, maxX * (0.65 + Math.random() * 0.35))
  if(Math.abs(wanderTargetX - posX) < 40)wanderTargetX = goLeft ? 12 : maxX - 8
  wanderActive = true; wanderLastAt = performance.now(); lastNoteAt = 0
  stopWanderRaf(); wanderRaf = requestAnimationFrame(stepWanderRaf); tickAnimation(true)
 }

 function startGravityDrop(){
  stopDropRaf()
  if(Math.abs(posY) < 2){applyPos(posX, 0, false); triggerSquashBounce(); return}
  let vy = 0, prev = performance.now()
  const step = now => {
   if(dragActive){dropRaf = 0; return}
   const dt = Math.min(0.04, Math.max(0.004, (now - prev) / 1000))
   prev = now; vy += 2600 * dt
   const nextY = posY + vy * dt
   if(nextY >= 0){dropRaf = 0; applyPos(posX, 0, false); triggerSquashBounce(); tickAnimation(true); return}
   applyPos(posX, nextY, true); dropRaf = requestAnimationFrame(step)
  }
  dropRaf = requestAnimationFrame(step)
 }

 function syncVisibility(){
  stage.hidden = !visible
  bubble.hidden=true
  menu.hidden = true
  const btn = document.getElementById('manquToggle')
  if(btn){
   btn.setAttribute('aria-pressed', String(visible))
   btn.title = visible ? '隐藏满区桌宠' : '召唤满区桌宠'
  }
  if(visible){
   applyPos(posX, 0, false); resetIdleTimer(); scheduleWander(); tickAnimation(true); ensureFxLoop()
  }else{
   clearTimeout(animTimer); clearTimeout(wanderTimer); clearTimeout(dozeTimer); stopWanderRaf(); stopDropRaf()
   if(fxRaf){cancelAnimationFrame(fxRaf); fxRaf = 0}
  }
 }

 function openMenu(){
  bubble.hidden=true
  menu.innerHTML = `<div class="mqTitle">满区Manqu</div>
   <button data-mq="wave">打招呼</button>
   <button data-mq="wink">俏皮Wink</button>
   <button data-mq="jump">跳一下</button>
   <button data-mq="wander">散步哼歌</button>
   <button data-mq="lvdong">${lvdongActive ? '收回头顶绿冻' : '召唤头顶绿冻'}</button>
   <button data-mq="sweat">无语大汗滴</button>
   <button data-mq="doze">打盹小憩</button>
   <button data-mq="home">回到左下角</button>
   <button data-mq="talk">桌宠台词气泡 · ${talk?'开':'关'}</button>
   <button data-mq="hide">先隐藏桌宠</button>`
  menu.hidden = false
  const mx = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, posX))
  menu.style.left = mx + 'px'
  menu.style.bottom = Math.min(innerHeight-menu.offsetHeight-8,Math.abs(posY)+ACTOR_HEIGHT-16) + 'px'
 }

 actor.addEventListener('pointerdown', e => {
  if(e.button !== 0)return
  e.preventDefault(); e.stopPropagation(); menu.hidden = true
  resetIdleTimer(); stopDropRaf()
  dragActive = true; dragMoved = false
  dragStartX = e.clientX; dragStartY = e.clientY; dragLastX = e.clientX
  dragOriginX = posX; dragOriginY = posY
  wanderActive = false; stopWanderRaf(); lookDir = null
  actor.dataset.dragging = '1'; actor.dataset.direct = '1'
  try{actor.setPointerCapture(e.pointerId)}catch{}
 })
 actor.addEventListener('pointermove', e => {
  if(!dragActive)return
  const dx = e.clientX - dragStartX, dy = e.clientY - dragStartY
  if(Math.hypot(dx, dy) > 4)dragMoved = true
  if(!dragMoved)return
  const stepDx = e.clientX - dragLastX; dragLastX = e.clientX
  if(Math.abs(stepDx) > 0.5)dragDir = stepDx >= 0 ? 'running-right' : 'running-left'
  dragTiltDeg = Math.max(-14, Math.min(14, stepDx * 0.9))
  applyPos(dragOriginX + dx, dragOriginY + dy, true)
  const now = performance.now()
  if(now - lastDragFrameAt >= DRAG_FRAME_MS){
   lastDragFrameAt = now; dragFrameIdx += 1
   if(Math.abs(stepDx) > 8){
    const spots = dragDir === 'running-right'
     ? [{x:.56,y:.56,vx:-18,vy:16},{x:.80,y:.58,vx:20,vy:18},{x:.68,y:.49,vx:4,vy:-12}]
     : [{x:.44,y:.56,vx:18,vy:16},{x:.20,y:.58,vx:-20,vy:18},{x:.32,y:.49,vx:-4,vy:-12}]
    for(const sp of spots)spawnParticles('sweat', 1, {x: canvas.width * sp.x, y: padTopPx + manqH * sp.y, vx: sp.vx, vy: sp.vy, life: 580, size: (20 + Math.random() * 8) * dpr})
   }
   tickAnimation(false)
  }
 })
 actor.addEventListener('pointerup', e => {
  if(!dragActive)return
  dragActive = false; dragTiltDeg = 0; actor.dataset.dragging = '0'; actor.dataset.direct = '0'
  try{actor.releasePointerCapture(e.pointerId)}catch{}
  if(dragMoved){startGravityDrop(); tickAnimation(true)}
 })
 actor.addEventListener('click', e => {
  e.stopPropagation(); menu.hidden = true
  if(dragMoved)return
  if(e.ctrlKey || e.metaKey){triggerSweat(); return}
  if(e.shiftKey || e.altKey){toggleLvdong(); return}
  if(e.detail >= 2)return
  if(Math.random()<.4)say('放学一起走吗？')
  playOnce('waving')
 })
 actor.addEventListener('auxclick', e => {if(e.button === 1){e.preventDefault(); e.stopPropagation(); triggerSweat()}})
 actor.addEventListener('dblclick', e => {e.stopPropagation(); menu.hidden = true; triggerWink();say('收到你的双击啦！')})
 actor.addEventListener('contextmenu', e => {
  e.preventDefault(); e.stopPropagation()
  if(e.shiftKey || e.altKey){startManualWander(); return}
  if(menu.hidden)openMenu(); else menu.hidden = true
 })
 actor.addEventListener('mousemove', e => {
  if(!visible || dragActive || reducedMotion)return
  const now = performance.now()
  if(now - petLastAt > 900){petStrokeCount = 0; petLastDir = 0; petLastX = e.clientX}
  const dx = e.clientX - petLastX
  if(Math.abs(dx) >= 8){
   const dir = dx > 0 ? 1 : -1
   if(petLastDir !== 0 && dir !== petLastDir)petStrokeCount += 1
   petLastDir = dir; petLastX = e.clientX; petLastAt = now
   if(petStrokeCount >= 3){
    petStrokeCount = 0; resetIdleTimer(); pettingUntil = now + 1500
    record('stroke');say('再摸一下就要睡着啦。')
    spawnParticles('heart', 4); triggerSquashBounce(); tickAnimation(true)
   }
  }
 })
 menu.addEventListener('click', e => {
  const b = e.target.closest('button[data-mq]')
  if(!b)return
  e.stopPropagation(); menu.hidden = true
  const act = b.dataset.mq
  if(act==='talk'){
   talk=!talk
   try{localStorage.setItem('hazel.manqu.talk',talk?'1':'0')}catch{}
   if(talk)say('我回来啦！')
  }
  else if(act === 'wave')playOnce('waving')
  else if(act === 'wink')triggerWink()
  else if(act === 'jump'){playOnce('jumping'); spawnParticles('heart', 3); spawnParticles('star', 2)}
  else if(act === 'wander')startManualWander()
  else if(act === 'lvdong')toggleLvdong()
  else if(act === 'sweat')triggerSweat()
  else if(act === 'doze'){clearTimeout(dozeTimer); wanderActive = false; stopWanderRaf(); lookDir = null; transientState = null; sweatUntil = 0; winkUntil = 0; isDozing = true; tickAnimation(true)}
  else if(act === 'home'){wanderActive = false; stopWanderRaf(); applyPos(18, 0, false); triggerSquashBounce()}
  else if(act === 'hide'){visible = false; try{localStorage.setItem(STORE_VISIBLE, '0')}catch{}; syncVisibility()}
 })
 document.addEventListener('click', e => {if(!menu.hidden && !menu.contains(e.target))menu.hidden = true})
 window.addEventListener('pointermove', e => {
  if(!visible || dragActive || wanderActive || transientState || isDozing || reducedMotion || sweatUntil > performance.now() || winkUntil > performance.now())return
  const r = actor.getBoundingClientRect()
  const dx = e.clientX - (r.left + r.width * 0.5)
  const dy = e.clientY - (r.top + r.height * 0.56)
  const dist = Math.hypot(dx, dy)
  const next = dist > LOOK_DEADZONE && dist < LOOK_RADIUS ? directionFor(dx, dy) : null
  if((next?.index ?? -1) !== (lookDir?.index ?? -1)){lookDir = next; tickAnimation(false)}
 }, {passive: true})
 window.addEventListener('resize', () => {if(visible)applyPos(posX, posY, false)})
 document.addEventListener('visibilitychange', () => {if(visible && !document.hidden){tickAnimation(true); ensureFxLoop()}})

 api = {
  isVisible: () => visible,
  toggleVisible(){
   visible = !visible
   try{localStorage.setItem(STORE_VISIBLE, visible ? '1' : '0')}catch{}
   syncVisibility()
   if(visible){playOnce('jumping'); spawnParticles('star', 3)}
   return visible
  },
  react(action){
   if(action==='route'){sayPage();return}
   if(action==='lottery'){say('今晚就补这条！');action='right'}
   if(!visible || reducedMotion)return
   if(action === 'right'){playOnce('jumping'); spawnParticles('heart', 3); spawnParticles('star', 3)}
   else if(action === 'wrong'){playOnce('failed'); triggerSweat()}
   else if(action === 'search')triggerSweat()
   else if(action === 'star' || action === 'seen')triggerWink()
  }
 }
 syncVisibility();sayPage()
}
