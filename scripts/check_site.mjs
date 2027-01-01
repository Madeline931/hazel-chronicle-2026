// Run against a clean checkout. No browser, source archive or network required.
import assert from 'node:assert/strict'
import shareHashes from './share-pair.cjs'
import {readFile,stat,readdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {init,db} from '../js/data.js'
import {buildRelations,relations} from '../js/relations.js'
import {buildMoments} from '../js/moments.js'

const root=new URL('../',import.meta.url)
const text=path=>readFile(new URL(path,root),'utf8')
async function asset(path,base=root){
 const url=new URL(path,base)
 assert(url.href.startsWith(root.href),path)
 const info=await stat(url)
 assert(info.isFile()&&info.size>0,path)
}
const html=await text('index.html')
for(const [,path] of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g))await asset(path)
for(const name of await readdir(new URL('js/',root),{recursive:true})){
 if(!name.endsWith('.js'))continue
 const file=new URL('js/'+name.replaceAll('\\','/'),root)
 execFileSync(process.execPath,['--check',fileURLToPath(file)])
 for(const [,path] of (await text(file)).matchAll(/(?:from\s+|import\(\s*)['"](\.[^'"]+\.js)['"]/g))await asset(path,file)
}
const site='https://madeline931.github.io/hazel-chronicle-2026/'
for(const name of ['og:image','twitter:image'])assert(html.includes(`"${name}" content="${site}assets/share.jpg"`))
assert(html.includes(`"og:url" content="${site}"`))
const jpeg=await readFile(new URL('assets/share.jpg',root))
assert.equal(jpeg.readUInt16BE(0),0xffd8)
const frame=jpeg.indexOf(Buffer.from([0xff,0xc0]))
assert(frame>=0,'Expected baseline JPEG')
assert.deepEqual([jpeg.readUInt16BE(frame+7),jpeg.readUInt16BE(frame+5)],[1200,630])
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(await text(path))})
await init()
buildRelations()
buildMoments()
assert.deepEqual(relations(db.lines[0].key).sources.map(s=>s.key),['t13','t89'])
assert.equal(db.images.length,47)
assert.equal(db.gallery.length,43)
assert.equal(new Set(db.gallery.map(x=>x.src)).size,43)
const shareCard=await text('scripts/share-card.html')
assert.deepEqual(shareHashes(),JSON.parse(await text('scripts/share-pair.json')),
 'Share card inputs or image changed. Run node scripts/browser_check.cjs --cover')
assert(shareCard.includes(`${db.events.length}场直播`)&&shareCard.includes(`${db.clips.length}条切片`),'share-card.html stats out of date; update and regenerate assets/share.jpg')
for(const x of [...db.images,...db.styles])await asset('assets/'+x.src)
for(const name of ['spritesheet.webp','manqu_wink.webp','lvdong_cutout.webp','lvdong_sleep_cutout.webp','lvdong_anchors.json'])await asset('assets/manqu/'+name)
globalThis.window={addEventListener(){}}
const {catalog}=await import('../js/views/catalog.js')
const gallery=catalog('photos','')
assert.deepEqual([...gallery.matchAll(/data-gallery="(\d+)"><img [^>]*src="\.\/assets\/([^"]+)"/g)].map(m=>[+m[1],m[2]]),db.gallery.map((x,i)=>[i,x.src]))
assert.equal((catalog('share','e56,cBV1BUKG6SEcU').match(/<article /g)||[]).length,2)
console.log('PASS modules, site assets, social preview, 43 gallery items, source links and playlist')
