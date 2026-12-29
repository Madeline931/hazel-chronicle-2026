// Run with Node.js from the project directory, no browser or network needed.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {init,db,get} from '../js/data.js'
import {links} from '../js/book-links.js'
import {buildRelations,relations} from '../js/relations.js'
import {buildMoments,moments,timeLinks} from '../js/moments.js'
import {topics} from '../js/topics.js'

globalThis.fetch=async file=>({
 ok:true,json:async()=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))
})
await init()
buildRelations()
const byText=new Map(links.map(([s,terms,refs])=>[s,{terms,refs}]))
assert.equal(byText.size,links.length)
const counts=[0,0]
let total=0
for(const line of db.lines){
 const row=byText.get(line.title)
 assert(row?.terms,line.key+' needs review')
 const {sources}=relations(line.key)
 assert.deepEqual(sources.map(x=>x.key),row.refs,line.key+' has a missing or changed source')
 assert.equal(new Set(row.refs).size,row.refs.length)
 for(const x of sources){
  assert(relations(x.key).sources.includes(line))
  if(x.key[0]==='q')assert(x.url&&x.answer)
 }
 if(sources.length)counts[line.v]++
 total+=sources.length
}
const keys=k=>relations(k).sources.map(x=>x.key)
for(const key of ['b0-0-0','b1-0-1']){
 assert.deepEqual(keys(key),['t13','t89'])
 assert.match(relations(key).note,/203/)
}
assert.deepEqual(keys('b0-0-4'),[])
assert(keys('b0-0-2').includes('e7'))
assert(keys('b0-0-2').includes('cBV16e6iBTEvf'))
assert.deepEqual(keys('b1-0-62'),['t67','q45'])
buildMoments()
for(const q of db.quiz){
 const [point]=moments(q.key)
 assert.equal(point.url,q.url)
 assert.equal(point.p,q.p)
 assert.equal(point.sec,q.time.split(':').reduce((s,x)=>s*60+Number(x),0))
 assert.equal(point.kind,q.seq?'quiz':'clip')
 if(q.seq)assert(moments('e'+q.seq).includes(point))
}
const estimates=db.events.flatMap(x=>moments(x.key)).filter(m=>m.floor)
assert.equal(estimates.length,8)
for(const m of estimates){
 assert(moments('t'+m.floor).includes(m))
 assert(m.sec<get('e'+m.seq).sec)
 assert.equal(new URL(m.url).searchParams.get('t'),String(m.sec))
}
assert.deepEqual(moments('e245').map(m=>m.sec),[7200,9600])
assert.deepEqual(moments('b1-0-86').map(m=>m.kind),['after'])
assert.equal(moments('b1-0-21')[0].sec,1820)
assert.equal(moments('b1-0-10')[0].sec,3720)
assert.match(timeLinks('b0-2-7'),/p=2&amp;t=3579/)
assert.match(timeLinks('b0-2-0'),/民间长切/)
for(const key of ['b0-0-0','b1-0-1','t13','t89','t8'])assert.equal(moments(key).length,0)
assert(db.events.filter(x=>x.summary.includes('已定位的话题见右栏')).every(topics))
const timed=rows=>rows.filter(x=>moments(x.key).length).length
const playable=db.lines.filter(x=>moments(x.key).length||keys(x.key).some(k=>k.startsWith('c')))
console.log('Timed lines, floors, events:',...[db.lines,db.trivia,db.events].map(timed))
console.log('Playable lines:',playable.length,'Event topics:',db.events.filter(topics).length)
const first=get('b0-0-0')
first.title='unreviewed replacement'
buildRelations()
buildMoments()
assert.deepEqual(keys(first.key),[])
assert(!keys('t13').includes(first.key))
console.log('PASS: checked',db.lines.length,'lines;',counts,'linked by version;',total,'references')
