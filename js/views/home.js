import {db,clip,get} from '../data.js'
import {state} from '../store.js'
import {icon,img,h,go,link,bv,dur,pick,dialog} from '../ui.js'
import {heatmap} from '../charts.js'
import {hot,chips} from '../search.js'
const pool=[3,7,8,9,12,13,18,23,38,39,40,47,53,57,72,74,86,98,110,130,145,151,158,193,215,220,224,238,355,366,367,376,377,400,413,416,418]
let current=pool[Math.floor(Date.now()/86400000)%pool.length]
export function draw(change=false){
 if(change)current=pick(pool.filter(id=>id!==current))
 const x=get('t'+current)
 return `<div class="row between"><h2>${icon('spark')} 今日冷知识</h2><button data-draw>${icon('refresh')} 换一条</button></div>
 <p>${h(x.id===8?'7 月 22 日玩《INSIDE》时，小满吧唧了一下嘴，绿冻把这一声叫作“假 mua”。切片在 7 月 25 日发布。':x.title)}</p><div>${go(x.key,'贴吧 #'+x.id+' 楼 ↗')}</div>${img('tieba/f077_1.webp','哦对的对的','sticker')}`
}
export function home(){
 const art=state.cover
 return `<section class="cover paper">
 <div class="rings">${'<i></i>'.repeat(6)}</div>
 <div class="heroArt"><div class="halo"></div>${img('outfits/'+art+'.webp',db.styles[art-1].alt,'heroFigure',true)}
 <svg class="doodles" viewBox="0 0 420 310" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <path d="M71 79Q89 86 89 105Q91 86 108 79Q89 76 89 57Q87 76 71 79Z" fill="#ffe082" stroke="#d8a43f" stroke-width="2.2"/>
 <path d="M120 58v-18m-8 9h16M310 183v-19m-10 10h20" stroke="#55b97e" stroke-width="3"/>
 <path d="M332 56q0-21 18-14q12 8-11 36q-33-12-26-26q7-10 19 4Z" stroke="#d67678" fill="#ffd1d3" stroke-width="3"/>
 <path d="M48 229q-26 6-23-11q6-18 26-9q33 20-45 60" stroke="#67b68d" stroke-dasharray="5 6" stroke-width="2.5"/>
 </svg></div>
 <div class="intro"><div class="row eyebrow"><span>高一八班</span>VIRTUAREAL/27期生</div>
 <h1>灰泽满<em>Hazel</em></h1>
 <div class="subtitle">${db.edition.year}年度直播编年手账</div>
 <label class="search heroSearch">${icon('search')}<input id="homeQuery" aria-label="全站搜梗" placeholder="搜梗、直播、切片、冷知识…"><kbd>Ctrl+K</kbd></label>
 <div class="tags">${chips(hot.slice(0,6))}<button class="more" data-query="">更多 ${icon('arrow')}</button></div></div>
 <button class="wardrobe" data-outfits>${icon('shirt')} 衣橱图鉴</button></section>
 <a class="yearEntry" href="#year">${icon('book')}<strong>年度回忆录</strong><span>从1月的“放学等我”，读到跨年倒数进入2027</span>${icon('arrow')}</a>
 <div class="row quick"><button class="primary" data-lottery>${icon('spark')} 今晚看哪场？</button><a href="#people">人物图谱</a><a href="#stories">经典梗百科</a><a href="#lexicon">满语词典</a><a href="#songs">满歌单</a></div>
 <div class="homegrid">${heatmap(true)}<section id="daily" class="paper">${draw()}</section></div>
 <section class="paper route"><div class="row between"><h2>${icon('play')} 新绿冻入坑路线</h2><span class="minor">10 段精选　·　14 分 03 秒</span><div class="row"><a href="#stories">经典梗百科 ${icon('arrow')}</a><a href="#people">人物档案 ${icon('arrow')}</a></div></div>
 <div class="stages">${['初印象','经典爆梗','关系性','感动成长'].map((name,i)=>`<div>
 <div class="stagepic">${img('tieba/'+['f001_1','f086_2','f234_1','f272_1'][i]+'.webp',name)}<b>0${i+1}</b></div><h3>${name}</h3>
 ${db.meta.route.filter(x=>x[0]===name).map(([,t,b])=>`<div class="row between">${link(bv(b),t)}<small>${dur(clip(b).dur_sec)}</small></div>`).join('')}</div>`).join('')}</div></section>`
}
export function outfits(){
 dialog('衣橱图鉴',`<p>共 ${db.styles.length} 套服装，点击图片查看大图。</p><div class="gallery styles">${db.styles.map(({src,alt},i)=>`<figure><button data-style="${i}">${img(src,alt,'',true)}</button><figcaption>${h(alt)}</figcaption><button data-cover="${i+1}" class="chip">${state.cover===i+1?'当前封面 ✓':'设为封面'}</button></figure>`).join('')}</div>`,'wide')
}

