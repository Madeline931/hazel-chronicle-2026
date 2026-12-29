import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {init,db,get,event,clip} from '../js/data.js'
import {chapters} from '../js/year.js'
import {yearView} from '../js/views/year.js'
import {compact} from '../js/typography.js'
import {mark} from '../js/ui.js'

globalThis.fetch=async file=>({
 ok:true,json:async()=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))
})
await init()
assert.equal(chapters.length,12)
const html=yearView('')
const anchors=new Set(),videos=new Set()
for(const [i,c] of chapters.entries()){
 const month=i+1
 assert(html.includes('id="chapter-'+month+'"'))
 assert(html.includes('href="#events/'+month+'"'))
 for(const [id] of c.events){
  assert.equal(Number(event(id).date.slice(5,7)),month)
  assert(!anchors.has(id))
  anchors.add(id)
 }
 assert(c.events.some(([id])=>event(id).clips.includes(c.video)&&clip(c.video).seq.includes(id)))
 videos.add(c.video)
 if(c.extra)assert(get(c.extra[0]))
}
assert.equal(videos.size,12)
for(const [raw,visible] of [
 ['灰泽满 Hazel 2026 年','灰泽满Hazel2026年'],
 ['B 站　/　共 19 条','B站/共19条'],
 ['第 1 / 10 题','第1/10题'],
 ['2026-01-16 #001','2026-01-16·#001'],
 ['P2 59:39','P2·59:39'],
 ['听 Poker Face 和 DJ','听Poker Face和DJ'],
 ['10 分 03 秒\nQuiz 空降','10分03秒\nQuiz空降']
]){
 assert.equal(compact(raw),visible)
 assert.equal(compact(visible),visible)
}
assert.equal(mark('《女鬼桥 1》','女鬼桥1'),'《<mark>女鬼桥1</mark>》')
for(const q of db.quiz){
 assert.equal(q.options.filter(x=>compact(x)===compact(q.answer)).length,1)
}
console.log('PASS',chapters.length,'chapters,',anchors.size,'events,',videos.size,'videos, typography and',db.quiz.length,'answers')
