import {get} from './data.js'
import {h,link,bv,dialog,$} from './ui.js'

export const playerButton=(id,p=1,t=0)=>`<button class="chip previewVideo" data-preview="${h(id)}" data-part="${p}" data-time="${t}">▷ 小窗试看</button>`
export function playerURL(id,p=1,t=0){
 if(!/^BV[\w]{10}$/.test(id)||!Number.isSafeInteger(p)||p<1||!Number.isSafeInteger(t)||t<0)throw Error('视频定位无效')
 return 'https://player.bilibili.com/player.html?'+new URLSearchParams({bvid:id,p,t,high_quality:1,autoplay:0})
}
export function openPlayer({preview:id,part,time}){
 const p=Number(part),t=Number(time)
 const src=playerURL(id,p,t)
 const url=new URL(bv(id))
 if(p>1)url.searchParams.set('p',p)
 if(t)url.searchParams.set('t',t)
 dialog('小窗试看',`<p>${h(get('c'+id)?.title||id)}</p>
  <iframe class="tinyPlayer" allowfullscreen title="B站播放器" referrerpolicy="strict-origin-when-cross-origin" src="${h(src)}"></iframe>
  <p>浏览器拦截或播放受限时，请打开原页。 ${link(url.href,'去B站看','primary')}</p>`,'wide')
 const frame=$('.tinyPlayer')
 $('#panel').addEventListener('close',()=>frame.remove(),{once:true})
}
