import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {init,db,get,clip} from '../js/data.js'
import {references} from '../js/stories.js'
import {buildRelations} from '../js/relations.js'
import {buildMoments,moments} from '../js/moments.js'
import {personView} from '../js/views/people.js'

globalThis.fetch=async file=>({
 ok:true,json:async()=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))
})
await init()
buildRelations()
buildMoments()
const keys=new Set()
const reverse=key=>(db.peopleRefs.get(key)||[]).map(p=>p.key)
for(const p of db.people){
 assert.equal(get(p.key),p)
 const html=personView(p)
 assert(!html.includes('undefined'))
 for(const id of references(p)){
  assert(get(id),id)
  assert(reverse(id).includes(p.key),id)
  keys.add(id)
 }
 for(const [id,word] of p.books||[]){
  assert(get(id).title.includes(word),id)
  assert(reverse(id).includes(p.key))
  keys.add(id)
 }
 for(const [id] of p.see||[]){
  assert(get(id),id)
  if(id[0]==='g')assert(reverse(id).includes(p.key))
 }
 for(const s of p.steps){
  for(const [bv] of s.videos||[]){
   const c=clip(bv)
   assert(!c.seq.length||c.seq.some(n=>s.events?.includes(n)),bv)
   assert(html.includes('/video/'+bv+'/'))
  }
  for(const n of s.questions||[]){
   assert(html.includes(get('q'+n).url.replaceAll('&','&amp;')))
  }
  if(s.estimate){
   const cue=moments('t'+s.estimate)[0]
   assert(cue.floor===s.estimate&&s.events.includes(cue.seq))
   assert(html.includes(cue.url))
  }
 }
 for(const [,id] of html.matchAll(/href="#item\/([^"]+)"/g))assert(get(id),id)
}
for(const id of ['t13','t89','q31','q78','b0-0-0','b1-0-1','t255'])assert.deepEqual(reverse(id),[])
for(const id of ['q51','q52','t52'])assert.deepEqual(reverse(id),['pmaid'])
for(const id of ['q58','t55','e181','e218'])assert.deepEqual(reverse(id),['proom'])
assert.deepEqual(reverse('b1-0-45'),['proom'])
assert.deepEqual(reverse('b0-2-20'),['pathlete'])
console.log('PASS',db.people.length,'profiles,',db.people.reduce((sum,p)=>sum+p.steps.length,0),'sections',
 Object.fromEntries([...'ectqb'].map(k=>[k,[...keys].filter(s=>s.startsWith(k)).length])))
