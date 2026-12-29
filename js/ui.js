import {defaultYear} from './year.js'
const paths={
 home:'M3 10L12 3l9 7v10h-6v-7H9v7H3z',
 calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2',
 book:'M12 6Q7 3 2 5v15q5-2 10 1q5-3 10-1V5q-5-2-10 1v15',
 film:'M2 6h20v15H2zM8 2l4 4l4-4M10 11l5 3l-5 3z',
 quiz:'M4 4h16v17H4zM9 10a3 3 0 1 1 4 3q-1 .5-1 2m0 2v.1',
 stats:'M4 3v18h17M9 16v-5m5 5V6m5 10V9',
 note:'M5 3h15v18H5zM3 7h4m-4 5h4m-4 5h4M11 8h5m-5 4h4',
 search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0m-2 5l6 6',
 night:'M20 15A9 9 0 0 1 9 3a9.1 9.1 0 1 0 11 12Z',
 sun:'M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 arrow:'M3 12h17m-6-6 6 6-6 6',close:'M5 5l14 14M5 19 19 5',
 refresh:'M20 4v6h-6M4 20v-6h6M4 9a8.5 8.5 0 0 1 16 1M4 14a8.5 8.5 0 0 0 16 1',
 shirt:'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z',
 star:'M12 2l3 7 7 .5-5.5 5L18 22l-6-4-6 4 1.5-7.5L2 9.5 9 9z',
 pin:'M6 3h12l-2 3v5l3 4H5l3-4V6zM12 15v7',
 check:'M4 12l5 5L20 6',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
 spark:'M10 3Q10 12 2 13q8 0 8 9q0-9 8-9Q10 12 10 3M19 2v6m-3-3h6',
 play:'M8 5v14l11-7Z', list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
 time:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7v5l4 2',
 face:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M8 10h.1m7.9 0h.1M8 14q4 5 8 0',
 camera:'M3 6h5l2-3h4l2 3h5v14H3zM16 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
 leaf:'M4 17C0 3 14 8 21 3q1 19-15 16m-3 3 12-12',
 down:'M5 9l7 7 7-7', plus:'M5 12h14M12 5v14'
}
export const icon=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
export const $=(s,p=document)=>p.querySelector(s)
export const all=(s,p=document)=>[...p.querySelectorAll(s)]
export const h=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
export const pad=n=>String(n).padStart(2,'0')
export const num=n=>'#'+String(n).padStart(3,'0')
export const dur=s=>s?[(s>=3600?Math.floor(s/3600):null),pad(Math.floor(s/60)%60),pad(s%60)].filter(x=>x!==null).join(':'):'时长未知'
export const hours=a=>(a.reduce((v,e)=>v+e.sec,0)/3600).toFixed(1)
export const views=n=>n?n.toLocaleString('zh-CN')+' 播放':'未收录播放量'
export const bv=id=>'https://www.bilibili.com/video/'+id+'/'
export const link=(url,label,cl='')=>`<a class="${cl}" href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)} ↗</a>`
export const pick=a=>a[Math.floor(Math.random()*a.length)]
export const img=(src,alt='',cls='',eager=false)=>`<img ${cls==='heroFigure'?'fetchpriority="high"':eager?'':'loading="lazy"'} decoding="async" src="./assets/${h(src)}" alt="${h(alt)}" class="${cls}">`
export const heading=(title,desc,n)=>`<section class="heading paper"><div><small>高一八班　 /　 ${defaultYear}</small><h1>${h(title)}</h1><span>${h(desc)}</span></div>${img('outfits/'+n+'.webp')}</section>`
export function toast(s){
 const el=$('#toast');el.textContent=s;el.hidden=false
 clearTimeout(el.timer);el.timer=setTimeout(()=>el.hidden=true,2600)
}
export function dialog(title,html,cls=''){
 const el=$('#panel');el.className=cls
 el.innerHTML=`<div class="row between"><h2>${h(title)}</h2><button data-close aria-label="关闭">${icon('close')}</button></div>`+html
 if(!el.open)el.showModal()
 el.scrollTop=0
}
export async function copy(text){
 try{await navigator.clipboard.writeText(text);toast('已复制到剪贴板')}
 catch{dialog('复制内容',`<textarea readonly>${h(text)}</textarea>`);$('#panel textarea').select()}
}
export const go=(key,label)=>`<a href="#item/${key}">${h(label)}</a>`
import {compact} from './typography.js'
export function mark(s,q){
 s=compact(String(s??''))
 if(!q)return h(s)
 const tokens=q.trim().split(/\s+/).filter(Boolean)
 if(!tokens.length)return h(s)
 const re=new RegExp('('+tokens.map(x=>x.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&')).join('|')+')','gi')
 return String(s).split(re).map((x,i)=>i%2?'<'+'mark>'+h(x)+'</mark>':h(x)).join('')
}
export function select(id,label,opts,val=''){
 return `<select data-filter="${id}" aria-label="${label}">${[ ['',label],...opts.map(x=>Array.isArray(x)?x:[x,x]) ].map(([v,t])=>`<option value="${h(v)}" ${v===val?'selected':''}>${h(t)}</option>`).join('')}</select>`
}
export function pager(n,page,size=12){
 const max=Math.ceil(n/size)
 if(!n)return '<p class="empty">没有匹配条目，试试其他关键词或筛选条件。</p>'
 return max<2?'':`<div class="pager"><button data-page="${page-1}" ${page===1?'disabled':''}>上一页</button>${page} / ${max}<button data-page="${page+1}" ${page===max?'disabled':''}>下一页</button></div>`
}

