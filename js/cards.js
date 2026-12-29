import {lexCard} from './views/lexicon.js'
import {songCard} from './views/songs.js'
import {relations} from './relations.js'
import {moments,timeLinks} from './moments.js'
import {topics} from './topics.js'
import {storyLinks,storyRow,storyView} from './views/stories.js'
import {personRow,personView} from './views/people.js'
import {db,event,clip} from './data.js'
import {item,done} from './store.js'
import {h,icon,img,num,link,bv,dur,hours,views,go,mark} from './ui.js'
export const progress=(n,total)=>`<progress max="${total}" value="${n}" aria-label="已看 ${n} / ${total}"></progress>`
export function actions(k){
 const v=item(k),keys=['star','pin',...('ec'.includes(k[0])?['seen']:[]),'note',...('ecs'.includes(k[0])?['selected']:[])]
 const labels={star:'收藏',pin:'待补档',seen:'已看完',note:'笔记',selected:'片单'}
 const noteBlock=(v.note||v.tags)?`<div class="mynote">${v.tags?`<div class="tags">${v.tags.split(/[、,，\s]+/).filter(Boolean).map(t=>`<small class="chip">#${h(t)}</small>`).join('')}</div>`:''}${v.note?`<p><b>📝 私人笔记：</b>${h(v.note)}</p>`:''}</div>`:''
 return `<div class="actions-wrap" data-actions="${k}">${noteBlock}<div class="actions">${keys.map(p=>`<button data-act="${p}" aria-pressed="${!!(v[p]||(p==='note'&&v.tags))}" title="${p==='selected'?'加入或移出分享片单':labels[p]}">${icon(({seen:'check',note:'edit',selected:'list'})[p]||p)}${labels[p]}</button>`).join('')}</div></div>`
}
export function video(c){
 return `<div class="clipline">${go(c.key,c.title)}<small>${h(c.author)}${c.seq.length>1?'·跨场关联（'+h(c.note)+'）':''}·${dur(c.dur_sec)}</small>${link(bv(c.BV),'播放')}</div>`
}
export const jump=q=>link(q.url,'Q'+q.id+'·'+q.topic+'·P'+q.p+'·'+q.time+(q.seq?'':'·民间长切'),'chip')
function relatedLines(k){
 const n=relations(k).sources.length
 return n?`<button class="chip" data-related="${k}">宝宝文学 · ${n} 句</button>`:''
}
export function card(x,open=false,q=''){
 const k=x.key
 if(k[0]==='p')return `<article class="paper story">${open?personView(x):personRow(x,q)}${actions(k)}</article>`
 if(k[0]==='g')return `<article class="paper story">${open?storyView(x):storyRow(x,q)}${actions(k)}</article>`
 if(k[0]==='l')return lexCard(x,actions,open)
 if(k[0]==='s')return songCard(x,actions,q)
 if(k[0]==='e')return `<article class="paper entry"><details ${open?'open':''}><summary><span class="date">${x.date.slice(5).replace('-','.')} <small>${h(x.slot)}</small></span>
 <span class="grow"><small>${num(x.id)}　${x.source}　/　${x.kind}</small><strong>${mark(x.title,q)}</strong>${topics(x)?`<small>切片话题 · ${mark(topics(x),q)}</small>`:''}</span><span class="minor">${dur(x.sec)} ${icon('down')}</span></summary>
 <div class="body"><div class="row">${x.url?link(x.url,'播放主本 · '+x.BV,'primary'):'未找到整场录像'}<small>${h(x.author)} · ${views(x.views)}</small></div>
 ${storyLinks(k)}
 ${topics(x)&&x.summary==='杂谈，已定位的话题见右栏'?'':`<p>${mark(x.summary.replace('已定位的话题见右栏','已定位的话题见下方素材').replace(/，(分段|详)?见第五节/,'').trim(),q)}</p>`}${x.tieba?`<blockquote><b>贴吧记 / 补充考据</b><br>${mark(x.tieba,q)}</blockquote>`:''}
 ${moments(k).length?`<h3>按时间回看 · ${moments(k).length}</h3>${timeLinks(k)}`:''}
 ${x.subs.length?'<h3>同场子段</h3>'+x.subs.map(s=>`<p>${link(s.url,s.label)} · ${dur(s.sec)}　${h(s.note)}</p>`).join(''):''}
 ${x.clips.length?`<h3>关联切片 · ${x.clips.length}</h3>${x.clips.map(b=>video(clip(b))).join('')}`:''}</div></details>${actions(k)}</article>`
 if(k[0]==='c')return `<article class="paper entry"><small>${h(x.cat)}　/　${h(x.pubdate||'日期待核')}　/　${dur(x.dur_sec)}</small>
 <h3>${link(bv(x.BV),x.title)}</h3><p class="minor">${h(x.author)}　·　${views(x.views)}　·　${x.BV}</p>
 ${storyLinks(k)}
 <div class="tags">${x.seq.map(id=>go('e'+id,num(id)+' '+event(id).date.slice(5))).join(' ')}${x.note?`<small>${h(x.note)}</small>`:''}</div>${timeLinks(k)}${actions(k)}</article>`
 if(k[0]==='q')return `<article class="paper entry"><small>Hazel Quiz · Q${x.id} / ${h(x.topic)}</small><h3>${mark(x.title,q)}</h3>
 ${storyLinks(k)}
 <p class="row">${x.options.map(t=>t===x.answer?`<mark>✓${h(t)}</mark>`:`<span>${h(t)}</span>`).join('')}</p><div class="row">${jump(x)} ${x.seq?go('e'+x.seq,'查看'+num(x.seq)):''}</div>${actions(k)}</article>`
 if(k[0]==='t')return `<article class="paper entry"><div class="row between"><b>贴吧冷知识楼 #${x.id} 楼</b>${link('https://tieba.baidu.com/p/11100902729','原帖')}</div>
 <p class="verbatim">${mark(x.title||(x.images.length?'纯图楼层':'该楼未留存正文。'),q)}</p>${x.id===8?go('e141','校时修正 · 注水日对应 7 月 22 日 #141'):''}
 ${[...new Set(x.title.match(/BV[A-Za-z0-9]{10}/g)||[])].map(b=>link(bv(b),b)).join(' ')}
 ${k==='t67'?'<p class="minor">离家时长有两种说法。本楼写两小时，Quiz 第 45 题记为一小时。</p>':''}
 ${storyLinks(k)}
 ${timeLinks(k)}
 <div class="tags">${relatedLines(k)}${x.tags.map(t=>`<small>${t}</small>`).join('')}</div>
 ${x.images.map(([file,alt])=>`<button class="thumb" data-photo="${db.images.findIndex(y=>y.src==='tieba/'+file)}">${img('tieba/'+file,alt)}</button>`).join('')}${actions(k)}</article>`
 const {sources}=relations(k)
 const cuts=sources.filter(r=>r.key[0]==='c').length
 const cue=moments(k)[0]
 const badge=cue?(cue.floor?'贴吧估时':cue.seq?'录播空降':'长切空降'):cuts?cuts+' 条切片':sources.length?sources.length+' 条素材':'待考据'
 return `<button class="line" data-related="${k}"><small>${h(x.group)}<br>${badge}</small><span>${mark(x.title,q)}</span>${icon('search')}</button>`
}
export function arcs(){
 return `<div class="grid arcs">${Object.entries(db.arcs).map(([name,ids],i)=>`<a class="paper" href="#arc/${i}"><small>专题 ${String(i+1).padStart(2,'0')} · ${hours(ids.map(event))} 小时</small><h3>${name} ${icon('arrow')}</h3>${progress(done(ids),ids.length)}<small>已看 ${done(ids)} / ${ids.length} 场</small></a>`).join('')}</div>`
}


