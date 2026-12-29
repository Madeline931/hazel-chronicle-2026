import {h,go,num,dur,views,bv,link,mark} from '../ui.js'
import {playerButton} from '../player.js'

export function songCard(x,actions,q=''){
 const url=bv(x.BV)+(x.part?'?p='+x.part:'')
 const refs=x.seq.map(n=>go('e'+n,num(n))).join(' ')
 return `<article class="paper song">
 <small>${x.date} · ${x.group} · ${refs||'按投稿日'} ${x.part?'· P'+x.part:''}</small>
 <h3>${mark(x.title,q)}</h3>
 <div>${mark(x.note||x.author,q)} · ${dur(x.sec)} · ${x.part?'整稿':''}${views(x.views)}</div>
 <div class="tags">${link(url,'去B站看','chip')}${playerButton(x.BV,x.part)}${go(x.source,'查看来源')}</div>
 ${actions(x.key)}</article>`
}
