import {get} from './data.js'
const key='hazel.chronicle.2026.v1'
export const stampKey='hazel.stamps.2026'
const stampFields=new Set(['best','lex','map','jelly','stroke','walk'])
function validStamps(log){
 if(!log||Array.isArray(log)||typeof log!=='object')throw Error('印章格式错误')
 for(const [k,v] of Object.entries(log)){
  if(!stampFields.has(k)||!Number.isSafeInteger(v)||v<0||(k==='best'&&v>100))throw Error('印章数据错误')
 }
 return {...log}
}
export function stampHistory(){
 try{return validStamps(JSON.parse(localStorage.getItem(stampKey)??'{}'))}catch{return {}}
}
export function exportBackup(){
 return {...state,stamps:stampHistory()}
}
export function validateBackup(raw){
 const data=validate(raw)
 if(Object.hasOwn(raw,'stamps'))data.stamps=validStamps(raw.stamps)
 return data
}
export function restoreBackup(raw){
 const {stamps,...next}=validateBackup(raw)
 // Legacy exports carry no achievement history. Keep the current one intact.
 if(stamps===undefined)return restore(next)
 const previous=localStorage.getItem(stampKey)
 localStorage.setItem(stampKey,JSON.stringify(stamps))
 try{localStorage.setItem(key,JSON.stringify(next))}
 catch(error){
  if(previous===null)localStorage.removeItem(stampKey)
  else localStorage.setItem(stampKey,previous)
  throw error
 }
 state=next
 publish()
}
const empty=()=>({version:1,items:{},wrong:[],cover:8})
export let state=empty()
const subscribers=new Set()
export function subscribe(fn){subscribers.add(fn);return ()=>subscribers.delete(fn)}
function publish(){subscribers.forEach(fn=>fn())}
export const item=k=>state.items[k]||{}
export const done=ids=>ids.filter(i=>item('e'+i).seen).length
export function validate(data){
 if(data?.version!==1||!Array.isArray(data.wrong)||!data.items||Array.isArray(data.items)||typeof data.items!=='object'||!Number.isInteger(data.cover)||data.cover<1||data.cover>12)throw Error('备份格式或版本不匹配')
 const next=empty()
 next.cover=data.cover
 for(const n of data.wrong){
  if(!Number.isInteger(n)||!get('q'+n))throw Error('无效错题编号')
  if(!next.wrong.includes(n))next.wrong.push(n)
 }
 for(const [k,v] of Object.entries(data.items)){
  if(!get(k)||!['e','c','t','q','g','p','l','s'].includes(k[0])||!v||typeof v!=='object'||Array.isArray(v))throw Error('无效条目')
  for(const [prop,val] of Object.entries(v)){
   if(['tags','note'].includes(prop)?typeof val!=='string':(!['star','pin','seen','selected'].includes(prop)||typeof val!=='boolean'))throw Error('条目格式有误')
  }
  next.items[k]={...v}
 }
 return next
}
export function restore(data){
 const next=validate(data)
 localStorage.setItem(key,JSON.stringify(next));state=next;publish()
}
export function load(){
 const str=localStorage.getItem(key)
 state=str?validate(JSON.parse(str)):empty()
 publish()
}
export function patch(k,change){
 const v={...item(k),...change}
 if(change.seen)v.pin=false
 if(change.pin)v.seen=false
 const items={...state.items,[k]:v}
 if(!Object.values(v).some(Boolean))delete items[k]
 restore({...state,items})
}
export function mistake(n,wrong){
 const set=new Set(state.wrong)
 if(wrong)set.add(n);else set.delete(n)
 restore({...state,wrong:[...set]})
}
globalThis.window?.addEventListener('storage',e=>{if(e.key===key||e.key===null)load()})

