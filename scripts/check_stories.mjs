// Check references without network access or a browser.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {init,db,get,clip,event} from '../js/data.js'
import {stories,references} from '../js/stories.js'
import {storyView} from '../js/views/stories.js'
globalThis.fetch=async file=>({
 ok:true,json:async()=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))
})
await init()
const all=new Set()
const parts=[]
for(const story of stories){
 assert.equal(get(story.key),story)
 assert.equal(story.date,'2026-'+story.steps[0].day)
 const days=story.steps.map(s=>s.day)
 assert.deepEqual(days,[...days].sort())
 const refs=references(story)
 assert(refs.has('c'+story.lead))
 for(const key of refs){
  assert(get(key),key)
  assert(db.storyRefs.get(key).includes(story))
  all.add(key)
 }
 for(const [key,phrase] of story.books||[]){
  assert(get(key).title.includes(phrase))
  assert(db.storyRefs.get(key).includes(story))
  all.add(key)
 }
 for(const s of story.steps){
  const date='2026-'+s.day
  for(const id of s.events||[])assert.equal(event(id).date,date)
  for(const [id,,part] of s.videos||[]){
   const c=clip(id)
   assert(c.seq.length?c.seq.some(i=>event(i).date===date):c.pubdate.startsWith(date),id)
   if(part)parts.push([id,part])
  }
 }
 const html=storyView(story)
 assert(!html.includes('undefined'))
 for(const [,k] of html.matchAll(/href="#item\/([^"]+)"/g))assert(get(k),k)
}
assert.deepEqual(parts,[['BV1N59NBoEXJ',1],['BV1N59NBoEXJ',2]])
assert.equal(clip('BV1WE3g6cEFX').pubdate.slice(0,10),'2026-07-25')
assert.equal(event(141).date,'2026-07-22')
for(const key of ['t13','t89','b0-0-0','b1-0-1','b0-3-22'])assert(!db.storyRefs.has(key),key)
console.log('PASS',stories.length,'stories,',stories.reduce((n,s)=>n+s.steps.length,0),'steps',
 Object.fromEntries([...'ectb'].map(t=>[t,[...all].filter(k=>k.startsWith(t)).length])))
