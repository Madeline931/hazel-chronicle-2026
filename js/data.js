import {stories,references} from './stories.js'
import {people} from './people.js'
import {lexicon} from './lexicon.js'
import {buildSongs} from './songs.js'
export const db={},records=new Map()
import {edition,defaultYear} from './year.js'
export async function readYear(year=defaultYear){
 const spec=edition(year)
 const snapshot={edition:spec}
 await Promise.all(['events','clips','trivia','quiz','bbhzm','arcs','meta'].map(async name=>{
  const r=await fetch(spec.base+name+'.json')
  if(!r.ok)throw Error(name+' 数据读取失败')
  snapshot[name]=await r.json()
 }))
 if(!snapshot.events.every(e=>e.date.startsWith(year+'-')))throw Error('场次年份与档案不符')
 return snapshot
}
export async function init(){
 Object.assign(db,await readYear())
 records.clear()
 db.videos=[...db.clips,...db.meta.official.filter(x=>!db.clips.some(c=>c.BV===x.BV))]
 db.lines=db.bbhzm.flatMap((groups,v)=>groups.flatMap((g,i)=>g.lines.map((title,j)=>({title,v,group:g.name,id:[v,i,j].join('-')}))))
 db.stories=stories
 db.people=people
 db.lexicon=lexicon
 db.songs=buildSongs(db)
 for(const [type,list] of Object.entries({e:db.events,c:db.videos,t:db.trivia,q:db.quiz,b:db.lines,g:db.stories,p:db.people,l:lexicon,s:db.songs})){
  for(const x of list){
   x.key=type+(type==='c'?x.BV:x.id)
   records.set(x.key,x)
  }
 }
 db.storyRefs=new Map()
 db.peopleRefs=new Map()
 for(const story of [...stories,...people]){
  const index=story.key[0]==='p'?db.peopleRefs:db.storyRefs
  const keys=references(story)
  for(const [target] of story.see||[])if(target.startsWith('g'))keys.add(target)
  for(const [key,phrase] of story.books||[]){
   if(get(key)?.title.includes(phrase))keys.add(key)
  }
  for(const key of keys){
   if(!index.has(key))index.set(key,[])
   index.get(key).push(story)
  }
 }
 db.images=db.trivia.flatMap(x=>x.images.map(([name,alt])=>({src:'tieba/'+name,alt:alt+' · #'+x.id+' 楼'})))
 // Original attachments retain their indices. The gallery and its viewer share one filtered list.
 const duplicateStickers=new Set(['tieba/f061_1.webp','tieba/f223_1.webp','tieba/f224_1.webp','tieba/f246_1.webp'])
 db.gallery=db.images.filter(image=>!duplicateStickers.has(image.src))
 db.styles=db.meta.styles.map((alt,i)=>({alt,src:'outfits/'+(i+1)+'.webp'}))
}
export const get=k=>records.get(k)
export const event=i=>get('e'+i)
export const clip=b=>get('c'+b)

