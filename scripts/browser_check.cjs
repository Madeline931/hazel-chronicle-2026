const {chromium}=require('playwright-core')
// Run from the project root with the optional playwright-core package.
const launch=async (size={width:1440,height:1000},extra=[])=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking',...extra]})
 const p=await browser.newPage({viewport:size}),errors=[]
 p.on('requestfailed',r=>{
  if(r.url().startsWith('http://127.0.0.1:39627/'))errors.push(r.url())
  console.log('failed',r.url().split('?')[0],r.failure())
 });p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack)})
 p.on('console',m=>{if(m.type()==='error'){
  const source=m.location().url
  if(!source||source.startsWith('http://127.0.0.1:39627/'))errors.push(m.text())
  else console.warn('External browser message',source.split('?')[0])
 }if(m.type()!=='log')console.log(m.location().url.split('?')[0],m.type(),m.text().slice(0,240))})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+r.url())})
 await p.goto('http://127.0.0.1:39627/hazel/')
 p.setDefaultTimeout(8000)
 return {p,browser,errors}
}



const fs=require('fs'),assert=require('node:assert/strict'),open=launch
fs.mkdirSync('.qa',{recursive:true})
const questions=require('../data/quiz.json')
;(async()=>{
if(process.argv.includes('--cover')){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.goto(require('node:url').pathToFileURL(__dirname+'/share-card.html').href)
  assert(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth>0)))
  await page.screenshot({path:'assets/share.jpg',type:'jpeg',quality:90})
 }finally{await browser.close()}
 return
}
const {compact}=await import('../js/typography.js')
const {p,browser,errors}=await open({width:1366,height:880})
const at=s=>p.locator(s).first(),click=s=>at(s).click(),wait=s=>at(s).waitFor(),count=s=>p.locator(s).count()
const goto=async hash=>{await p.evaluate(h=>location.hash=h,hash);await p.waitForFunction(h=>location.hash==='#'+h,hash);await p.waitForTimeout(140)}
const snap=async name=>p.screenshot({path:'.qa/'+name+'.jpg',quality:86})
const pet=async name=>{await p.waitForTimeout(520);await at('#character').screenshot({path:'.qa/'+name+'.png'})}
await p.waitForSelector('aside.live[data-head]',{timeout:35000})
await pet('base');await click('#poses');assert.equal(await count('[data-face]:is(button)'),24);assert.equal(await count('button[data-move]'),13)
await click('button[data-face="laugh"]');await pet('laugh')
await click('#view');await pet('close');await click('#view');await click('#pet');await wait('#speech a')
await click('#poses');await click('button[data-move=deny]');await pet('deny')
await click('#power');assert.equal(await at('#character').isVisible(),false);await click('#power')
console.log('PASS live, poses, camera, static')
await goto('quiz'); await click('[data-test="10"]')
for(let i=0;i<10;i++){
 const title=await at('.test h2').innerText(),q=questions.find(x=>compact(x.title)===title)
 const choices=await p.locator('.option').allTextContents()
 const good=choices.findIndex(x=>x.slice(2)===compact(q.answer))
 assert(good>=0,title)
 await click('[data-answer="'+(i===1?(good+1)%choices.length:good)+'"]')
 assert.equal(await at('.test a.chip').getAttribute('href'),q.url)
 if(i<2){console.log('reaction',await at('aside').evaluate(x=>[x.dataset.face,x.dataset.motion]));await pet('quiz'+i)}
 await click('[data-next]')
}
assert.match(await at('.grade').innerText(),/90%/)
await click('[data-quit]');await click('[data-test=wrong]');assert.match(await at('.test').innerText(),/1\/1/)
await click('[data-quit]')
for(const n of [20,120]){
 await click('[data-test="'+n+'"]');assert((await at('.test').innerText()).includes('1/'+n));await click('[data-quit]')
}
console.log('PASS quiz loops')
await click('#fold')
for(const s of ['home','events','arcs','arc/0','clips','trivia','books','books/1','photos','review','stats','mine']){
 await goto(s)
 assert((await at('main').innerText()).length>12,s)
 if(['events','stats','books','clips','trivia'].includes(s))await snap(s)
}
console.log('PASS views')
await goto('year/9')
assert.equal(await count('.monthPage'),12)
assert.equal(await at('.yearIndex [aria-current]').innerText(),'9月')
await click('#chapter-9 a[href="#events/9"]')
await wait('[data-filter=month]')
assert.equal(await at('[data-filter=month]').inputValue(),'9')
await click('[data-reset]')
assert.equal(await at('[data-filter=month]').inputValue(),'')
await goto('home');await click('#homeQuery');await at('#query').fill('太行山');await wait('.hit mark')
console.log('hits',await p.locator('#matches summary').allTextContents())
await click('.hit');await wait('article')
await p.keyboard.press('Control+k');await wait('#query');await p.keyboard.press('Escape')
await goto('books');await at('[data-filter=q]').fill('太行');await click('.line');await wait('#matches .hit');await p.keyboard.press('Escape')
await goto('photos');assert.equal(await count('.gallery figure'),43)
const thumbs=await p.locator('[data-gallery] img').evaluateAll(a=>a.map(im=>im.getAttribute('src')))
await click('[data-gallery="0"]')
const checkPhoto=async i=>{
 assert.equal(await at('#light img').getAttribute('src'),thumbs[i])
 assert((await at('#light b').innerText()).endsWith((i+1)+'/43'))
}
await checkPhoto(0);await click('[data-zoom=".5"]');await click('[data-slide="-1"]');await checkPhoto(42)
for(let i=0;i<43;i++){await p.keyboard.press('ArrowRight');await checkPhoto(i)}
await click('[data-slide="1"]');await checkPhoto(0);await p.keyboard.press('Escape')
console.log('PASS gallery order and wrapping')
await goto('home');await click('[data-outfits]');
assert.equal(await count('[data-style]'),12)
assert.equal(await count('[data-cover]'),12)
assert.equal(await count('.styles figcaption:has-text("厨娘")'),3)
await click('[data-style="11"]')
assert.match(await at('#light b').innerText(),/厨娘.*12\/12/)
await click('[data-slide="1"]')
assert.match(await at('#light b').innerText(),/小蛋糕白裙.*1\/12/)
await p.keyboard.press('Escape')
await click('[data-cover="4"]')
await click('#night');await snap('night')
await click('.square[href="#day/2026-04-03"]');await wait('article');assert.equal(await count('article details[open]'),2)
await click('[data-act=star]');await click('[data-act=pin]');assert.equal(await at('[data-act=pin]').getAttribute('aria-pressed'),'true')
await click('[data-act=seen]');await click('[data-act=selected]');await click('[data-act=note]')
await at('textarea').fill('01:23:10 <private>');await at('[name=tags]').fill('二创素材');await click('#notes button')
await goto('clips');await at('[data-filter=cat]').selectOption('官方投稿');assert.match(await at('#list').innerText(),/共19条/)
await click('[data-act=selected]');await click('[data-act=pin]');await click('[data-page="2"]')
await goto('mine');await p.reload();await wait('[data-export]')
assert.equal(await at('html').getAttribute('data-theme'),'night')
assert((await at('main').innerText()).includes('01:23:10 <private>'))
await click('[data-share]');const url=await at('textarea').inputValue()
assert(!url.includes('private'));console.log('share',url)
await click('a[href^="#share/"]');await wait('article');assert.equal(await count('article'),2)
await goto('mine')
const [dl]=await Promise.all([p.waitForEvent('download'),click('[data-export]')])
await dl.saveAs('.qa/backup.json')
const data=JSON.parse(fs.readFileSync('.qa/backup.json'))
assert(data.items.e56.seen&&data.items.e56.star&&data.items.cBV1BUKG6SEcU.pin);assert.equal(data.cover,4);assert.equal(data.wrong.length,1)
await click('[data-act=selected]')
await p.locator('#file').setInputFiles('.qa/backup.json');await click('#restore')
assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage['hazel.chronicle.2026.v1'])),data)
console.log('PASS search, notes, sharing, persistence and restore')
await goto('home');await p.setViewportSize({width:390,height:844})
for(const s of ['events','arcs','year/7','clips','trivia','books','photos','quiz','stats','mine','home']){
 await goto(s)
 const width=await p.evaluate(()=>document.documentElement.scrollWidth)
 assert(width<=390,s+' overflow '+width)
}
await click('[data-outfits]')
assert.equal(await count('[data-style]'),12)
await click('[data-style="11"]')
assert.match(await at('#light b').innerText(),/厨娘.*12\/12/)
await click('#light [data-close]')
await click('[data-cover="12"]')
assert.match(await at('.heroFigure').getAttribute('alt'),/厨娘/)
console.log('PASS mobile')
const phone=await browser.newPage({viewport:{width:390,height:844}})
const loads=[]
phone.on('request',r=>loads.push(r.url()))
await phone.goto('http://127.0.0.1:39627/hazel/')
await phone.waitForSelector('.heroFigure')
await phone.waitForLoadState('networkidle')
assert(!loads.some(s=>/spritesheet\.webp|assets\/cubism|live2dcubismcore/.test(s)))
assert.equal(loads.filter(s=>s.endsWith('/data/events.json')).length,1)
await phone.locator('#manquToggle').click()
await phone.waitForSelector('#manquStage')
await phone.locator('#manquToggle').click()
assert(await phone.locator('#manquStage').isHidden())
await phone.locator('#pet').click()
await phone.waitForSelector('aside.live[data-head]',{timeout:35000})
assert.equal(loads.filter(s=>s.endsWith('/spritesheet.webp')).length,1)
console.log('PASS mobile cold load and on-demand mascots')
await phone.close()
console.log('errors',errors)
assert.equal(errors.length,0)
await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})



