// Same-origin allowlist. Never store URLs containing queries or remote players.
const root=self.registration.scope
const prefix='hazel-chronicle:'+root+':'
const version=prefix+'2026-v5'
const names=[
 './','index.html','manifest.webmanifest','assets/jelly.webp','assets/outfits/icon.png',
 'assets/pwa-192.png','assets/pwa-512.png','assets/outfits/bust.webp','assets/outfits/8.webp','assets/manqu/manqu_wink.webp',
 ...['base','mobile','notebook','next'].map(x=>'css/'+x+'.css'),
 ...['events','clips','trivia','quiz','bbhzm','arcs','meta'].map(x=>'data/'+x+'.json'),
 ...('achievements book-links cards charts community data lexicon live2d-mascot lottery main manqu-pet moments people player relations search songs store stories topics typography ui year live2d/motions live2d/expressions live2d/face-effects views/catalog views/graph views/home views/lexicon views/people views/quiz views/songs views/stories views/year'.split(' ').map(x=>'js/'+x+'.js'))
]
const absolute=path=>new URL(path,root).href
const core=new Set(names.map(absolute))
const optional=new Set(Array.from({length:12},(_,i)=>absolute('assets/outfits/'+(i+1)+'.webp')))
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll([...core]))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 const url=new URL(req.url)
 url.hash=''
 if(req.method!=='GET'||(!core.has(url.href)&&!optional.has(url.href)))return
 e.respondWith((async()=>{
  const cache=await caches.open(version)
  try{
   const result=await fetch(req)
   if(result.ok&&!result.redirected&&result.type==='basic')await cache.put(req,result.clone()).catch(()=>{})
   return result
  }catch{
   return await cache.match(req)||Response.error()
  }
 })())
})
