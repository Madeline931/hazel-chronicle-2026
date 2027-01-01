import assert from 'node:assert/strict'
import {readFile,stat} from 'node:fs/promises'
import vm from 'node:vm'
import {init,db,get,readYear,event,clip} from '../js/data.js'
import {editions,edition,calendar} from '../js/year.js'
import {graphEdges,graph,layout} from '../js/views/graph.js'
import {buildMoments,moments} from '../js/moments.js'
import {issueURL,publicSite} from '../js/community.js'
import {playerURL} from '../js/player.js'
import {options,candidates} from '../js/lottery.js'
import {report,rank} from '../js/achievements.js'
import {state,stampKey,exportBackup,restoreBackup,validateBackup} from '../js/store.js'
const file=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(await file(path))})
await init()
buildMoments()
const profiles=db.people,edges=graphEdges(profiles)
assert(profiles.length>=30&&db.stories.length>=36)
assert.deepEqual([...new Set(profiles.map(x=>x.group))].map(s=>profiles.filter(p=>p.group===s).length),[10,3,15,8])
assert.equal(edges.length*2,profiles.flatMap(p=>p.see.filter(([k])=>k.startsWith('p'))).length)
assert.equal(new Set(edges.map(([a,b])=>a+'-'+b)).size,edges.length)
for(const p of profiles){
 assert(p.tags.length&&p.span&&p.relation&&p.steps.length)
 assert(edges.some(([a,b])=>a===p.key||b===p.key))
 for(const [k] of p.see)if(k.startsWith('p'))assert(get(k).see.some(([b])=>b===p.key),p.id)
 for(const step of p.steps)assert(['events','floors','videos','questions'].some(k=>step[k]?.length)||p.books.length,p.id)
}
for(const p of ['mom','dad','brother','lvdong','mentor','xiaolu','room'])assert(get('p'+p).steps.length>=4)
const html=graph(profiles)
assert.equal((html.match(/class="cross/g)||[]).length,edges.length)
const nodes=layout(profiles)
for(const [i,p] of nodes.entries()){
 assert(p.x>=67&&p.x<=984-67&&p.y>=20&&p.y<=576-20)
 for(const q of nodes.slice(i+1))assert(Math.abs(p.x-q.x)>=134||Math.abs(p.y-q.y)>=40,'node overlap')
}
assert.equal(new Set(db.stories.map(x=>x.group)).size,6)
for(const s of db.stories){
 assert(s.group&&s.aliases.length&&s.steps.length>=2)
 for(const step of s.steps){
  for(const id of step.estimates||[step.estimate].filter(Boolean)){
   const point=moments('t'+id).find(m=>m.floor===id)
   assert(step.floors.includes(id)&&step.events.includes(point.seq))
  }
  for(const [bv] of step.videos||[]){
   const seq=clip(bv).seq
   if(step.events&&seq.length)assert(seq.some(n=>step.events.includes(n)&&event(n).date==='2026-'+step.day),bv)
  }
 }
}
for(const x of [...db.events,...db.trivia,...db.people,...db.lines,...db.lexicon]){
 const url=new URL(issueURL(x))
 assert.equal(url.origin+url.pathname,'https://github.com/Madeline931/hazel-chronicle-2026/issues/new')
 assert(url.searchParams.get('title').includes(x.key))
 assert(url.searchParams.get('body').includes(publicSite+'#item/'+x.key))
 assert(url.searchParams.get('body').includes(x.title.slice(0,250)))
}
for(const form of ['correction','evidence','feature'])assert.match(await file('.github/ISSUE_TEMPLATE/'+form+'.yml'),/required: true/)
assert.equal(playerURL('BV1Q9yLz4Emi',33,5),'https://player.bilibili.com/player.html?bvid=BV1Q9yLz4Emi&p=33&t=5&high_quality=1&autoplay=0')
assert.throws(()=>playerURL('bad'))
for(const [i] of options.entries()){
 const pool=candidates(i,false)
 assert(pool.length>0)
 for(const x of pool)assert.equal(get(x.key),x)
 if(i===6)assert(pool.every(x=>x.dur_sec>0&&x.dur_sec<=600))
 state.items[pool[0].key]={seen:true}
 assert(!candidates(i,true).includes(pool[0]))
 state.items={}
}
// Round-trip via a fresh store, then try an older export and malformed input.
const memory=new Map()
globalThis.localStorage={
 getItem:k=>memory.get(k)??null,removeItem:k=>memory.delete(k),
 setItem(k,value){memory.set(k,value)}
}
const stamps={best:95,lex:2,map:4,jelly:1,stroke:3,walk:1}
memory.set(stampKey,JSON.stringify(stamps))
const snapshot=JSON.parse(JSON.stringify(exportBackup()))
assert.deepEqual(snapshot.stamps,stamps)
memory.clear()
restoreBackup(snapshot)
assert.deepEqual(exportBackup(),snapshot)
assert.deepEqual(report(),report(stamps))
const {stamps:unused,...legacy}=snapshot
restoreBackup({...legacy,cover:2})
assert.equal(state.cover,2)
assert.deepEqual(exportBackup().stamps,stamps)
assert(!Object.hasOwn(state,'stamps'))
for(const invalid of [null,[],0,{map:-1},{best:101},{lex:.5},{best:'95'},{custom:2}]){
 assert.throws(()=>validateBackup({...snapshot,stamps:invalid}))
}
const saved=new Map(memory)
const normalWrite=localStorage.setItem
localStorage.setItem=(k,v)=>{if(k!==stampKey)throw Error('quota');normalWrite(k,v)}
assert.throws(()=>restoreBackup({...snapshot,stamps:{best:0}}),/quota/)
assert.deepEqual(memory,saved)
assert.equal(state.cover,2)
localStorage.setItem=normalWrite
restoreBackup({...snapshot,stamps:{}})
assert.deepEqual(exportBackup().stamps,{})
delete globalThis.localStorage
assert.equal(report({}).earned,1)
assert.equal(rank(95),'风纪手账活字典')
assert.equal(report({best:95}).earned,3)
const earned=report({best:100,map:1,lex:1,jelly:1,stroke:1,walk:1},Object.fromEntries(db.events.map(x=>[x.key,{seen:true,note:'记录'}])))
assert.equal(earned.earned,16)
assert.equal(earned.hours,'768.2')
assert.deepEqual(calendar(2026),{length:365,offset:3})
assert.deepEqual(calendar(2027),{length:365,offset:4})
assert.equal(calendar(2028).length,366)
assert.throws(()=>edition(2027))
editions.set(2027,{year:2027,base:'./data/2027/',chapters:[]})
globalThis.fetch=async path=>{
 assert(path.startsWith('./data/2027/'))
 return {ok:true,json:async()=>[]}
}
assert.equal((await readYear(2027)).edition.year,2027)
assert.equal(db.events.length,290)
editions.delete(2027)
const manifest=JSON.parse(await file('manifest.webmanifest'))
assert.equal(manifest.scope,'./')
assert.equal(manifest.start_url,'./')
assert.equal(manifest.background_color,'#faf9f5')
assert.equal(manifest.theme_color,'#25744c')
for(const icon of manifest.icons){
 const png=await readFile(new URL('../'+icon.src,import.meta.url))
 assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20))
}
const scope=publicSite
const core=vm.runInNewContext((await file('sw.js'))+'; [...core]',{URL,self:{registration:{scope},addEventListener(){}}})
for(const url of core){
 assert(url.startsWith(scope))
 const path=url.slice(scope.length)||'index.html'
 assert(!/cubism_rig|spritesheet|tieba\//.test(path))
 assert((await stat(new URL('../'+path,import.meta.url))).isFile())
 if(path.endsWith('.js'))for(const [,id] of (await file(path)).matchAll(/from ['"](\.[^'"]+\.js)['"]/g))assert(core.includes(new URL(id,url).href),path+' '+id)
}
const workflow=await file('.github/workflows/pages.yml')
for(const k of ['next','lexicon','songs'])assert(workflow.split('  deploy:')[0].includes('check_'+k+'.mjs'))
assert(workflow.includes('manifest.webmanifest sw.js'))
console.log('PASS',edges.length,'graph edges, all issue links,',options.length,'lottery pools, 16 stamps, yearly isolation, player and',core.length,'PWA resources')
