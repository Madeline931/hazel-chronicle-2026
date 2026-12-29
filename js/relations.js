import {db,get} from './data.js'
import {links} from './book-links.js'

const byText=new Map(links.map(([title,terms,keys,note])=>[title,{terms,keys,note}]))
const forward=new Map(),reverse=new Map()

// A link is editorial. Keywords alone never add a result.
export function buildRelations(){
 forward.clear()
 reverse.clear()
 for(const line of db.lines){
  const row=byText.get(line.title)
  if(!row)continue
  const terms=row.terms.split(' ')
  const sources=row.keys.map(get).filter(x=>{
   if(!x)return false
   const body=sourceText(x).toLowerCase()
   return terms.some(w=>body.includes(w.toLowerCase()))
  })
  forward.set(line.key,{terms,sources,note:sources.length===row.keys.length?row.note:''})
  for(const x of sources){
   if(!reverse.has(x.key))reverse.set(x.key,[])
   reverse.get(x.key).push(line)
  }
 }
}
export function sourceText(x){
 if(x.key[0]==='e')return [x.title,x.summary,x.tieba].filter(Boolean).join(' · ')
 if(x.key[0]==='q')return x.title+'　'+x.answer
 return x.title
}
export function relations(key){
 return forward.get(key)||{terms:[],sources:reverse.get(key)||[]}
}
