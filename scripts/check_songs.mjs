import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {init,db,get,event} from '../js/data.js'
import {songTypes} from '../js/songs.js'
import {card} from '../js/cards.js'
import {validate} from '../js/store.js'

globalThis.fetch=async file=>({ok:true,json:async()=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))})
await init()
assert.deepEqual(new Set(db.songs.map(x=>x.group)),new Set(songTypes))
for(const x of db.songs){
 const source=get(x.source)
 assert.equal(get(x.key),x)
 assert.equal(source.BV,x.BV)
 assert.equal(source.views,x.views)
 assert.equal(x.date,x.seq.length?event(x.seq[0]).date:source.pubdate.slice(0,10))
 assert.deepEqual(x.seq,x.source[0]==='e'?[source.id]:source.seq)
 if(!x.part)assert.equal(x.sec,source.dur_sec??source.sec)
 else assert(x.sec>0)
 if(['官方翻唱','联动合唱'].includes(x.group))assert(db.meta.official.some(o=>o.BV===x.BV&&o.title.includes(x.title)))
 if(!x.part&&x.group==='直播歌切'&&x.title!=='云原神')assert(source.title.includes(x.title),x.title)
 const html=card(x)
 assert(html.includes('/video/'+x.BV+'/'+(x.part?'?p='+x.part:'')))
 assert(html.includes('data-preview="'+x.BV+'"')&&html.includes('data-part="'+(x.part||1)+'"'))
 validate({version:1,cover:1,wrong:[],items:{[x.key]:{selected:true}}})
}
for(const x of db.meta.official.filter(x=>/翻唱|演唱/.test(x.note)))assert(db.songs.some(s=>s.BV===x.BV))
for(const id of [131,195,237,257,283])assert(db.songs.some(x=>x.source==='e'+id))
const parts=db.songs.filter(x=>x.part&&x.BV==='BV1Q9yLz4Emi')
assert.deepEqual(parts.map(x=>x.part),Array.from({length:33},(_,i)=>i+2).filter(n=>![17,18].includes(n)))
assert.equal(parts.find(x=>x.part===33).title,'小幸运')
assert.equal(parts.reduce((n,x)=>n+x.sec,0),7119-80-8-25-22-51-76-23-21)
assert.deepEqual(db.songs.filter(x=>x.BV==='BV1a3SAzKEA4').map(x=>[x.part,x.sec]),[[1,279],[2,279]])
console.log('PASS songs',db.songs.length,'entries,',new Set(db.songs.map(x=>x.BV)).size,'BVs,',db.songs.filter(x=>x.part).length,'parts')
