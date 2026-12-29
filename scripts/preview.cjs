const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const types={'.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}
const prefix=process.argv.includes('--test')?'/hazel/':'/'
const port=prefix==='/'?39626:39627
http.createServer((req,res)=>{
 let name
 try{name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end();return}
 const file=path.resolve(root,name.slice(prefix.length)||'index.html')
 if(!name.startsWith(prefix)||!file.startsWith(root+path.sep)||file.includes('\0')||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'})
 fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+port+prefix
 console.log(url)
 if(prefix==='/')require('node:child_process').execFile('explorer.exe',[url])
})


