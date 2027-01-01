// Hash the checked-in bytes. Normalize text checkouts on Windows.
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
function hashes(){
 const sources=['scripts/share-card.html','assets/jelly.webp','assets/outfits/8.webp','assets/share.jpg']
 return Object.fromEntries(sources.map(file=>{
  const bytes=fs.readFileSync(path.resolve(__dirname,'..',file))
  const content=file.endsWith('.html')?bytes.toString('utf8').replace(/\r\n/g,'\n'):bytes
  return [file,createHash('sha256').update(content).digest('hex')]
 }))
}
module.exports=hashes
