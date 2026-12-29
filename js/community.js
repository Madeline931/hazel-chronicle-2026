import {link} from './ui.js'
export const publicSite='https://madeline931.github.io/hazel-chronicle-2026/'
export function issueURL({key,title}){
 const evidence=key[0]==='b'
 const params=new URLSearchParams({
  title:`[${evidence?'补充考据':'纠错'}] ${key} · ${title.replace(/\s+/g,' ').slice(0,52)}`,
  body:`条目 ${key}\n${publicSite}#item/${key}\n\n原文\n${title.slice(0,250)}${title.length>250?'…':''}\n\n建议修改或补充\n\n可核对的出处、分P与时间点\n`
 })
 return 'https://github.com/Madeline931/hazel-chronicle-2026/issues/new?'+params
}
export const contribute=x=>link(issueURL(x),'补充考据 / 纠错','chip')
