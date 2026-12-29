import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {init,db,get} from '../js/data.js'
import {lexGroups} from '../js/lexicon.js'
import {buildMoments} from '../js/moments.js'
import {card} from '../js/cards.js'
import {validate} from '../js/store.js'

globalThis.fetch=async file=>({ok:true,json:async()=>JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'))})
await init()
buildMoments()
assert(db.lexicon.length>=35)
assert.deepEqual(new Set(db.lexicon.map(x=>x.group)),new Set(lexGroups))
assert.equal(new Set(db.lexicon.map(x=>x.title)).size,db.lexicon.length)
for(const x of db.lexicon){
 assert.equal(get(x.key),x)
 assert(x.title&&x.summary&&x.hint&&x.refs.length)
 assert.equal(new Set(x.refs).size,x.refs.length)
 const html=card(x,true)
 assert(html.includes('aria-pressed="true"')&&html.includes('issues/new?'))
 for(const ref of x.refs){
  assert(get(ref),x.key+' '+ref)
  assert(html.includes('#item/'+ref))
  if(ref[0]==='q')assert(html.includes(get(ref).url.replaceAll('&','&amp;')))
 }
 validate({version:1,cover:1,wrong:[],items:{[x.key]:{star:true,note:'测试'}}})
}
console.log('PASS lexicon',db.lexicon.length,'cards,',db.lexicon.reduce((n,x)=>n+x.refs.length,0),'links,',lexGroups.length,'groups')
