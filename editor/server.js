import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'

const files = new Map([
  ['/graph.js','graph.js'],
  ['/models.js','models.js'],
  ['/GLTFLoader.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js'],
  ['/utils/BufferGeometryUtils.js','node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'],
  ['/SVGRenderer.js','node_modules/three/examples/jsm/renderers/SVGRenderer.js'],
  ['/renderers/Projector.js','node_modules/three/examples/jsm/renderers/Projector.js'],
  ['/', 'index.html'], ['/app.js','app.js'], ['/style.css','style.css'],
  ['/icons.js','node_modules/lucide/dist/umd/lucide.min.js'],
  ['/three.js','node_modules/three/build/three.module.js'],
  ['/three.core.js','node_modules/three/build/three.core.js'],
  ...['controls/OrbitControls','controls/TransformControls','geometries/RoundedBoxGeometry']
    .map(name => ['/'+name.split('/')[1]+'.js','node_modules/three/examples/jsm/'+name+'.js'])
])
const binary = fileURLToPath(new URL('../target/tranfusion',import.meta.url))
let busy = false
async function simulate(req,res) {
  if(req.headers['content-type'] !== 'application/json') return res.writeHead(415).end()
  let text = ''
  for await (const chunk of req) {
    text += chunk
    if(text.length > 16384) return res.writeHead(413).end()
  }
  let bodies
  try { bodies = JSON.parse(text) } catch { return res.writeHead(400).end() }
  if(!Array.isArray(bodies) || !bodies.length || bodies.length>32 ||
    !bodies.every(row=>Array.isArray(row) && row.length===12 && row.every((x,i)=>
      Number.isFinite(x) && (i<3 ? Math.abs(x)<=100 : i<6 ? x>=0.1 && x<=40 :
        i<8 ? x===0 || x===1 : i===8 ? Number.isInteger(x)&&x>=-1&&x<360 : Math.abs(x)<=100))))
    return res.writeHead(400).end()
  if(busy) return res.writeHead(429).end()
  busy=true
  try {
    const {stdout}=await promisify(execFile)(binary,bodies.flat().map(String),{timeout:10000,maxBuffer:3000000})
    const poses=stdout.trim().split(/\s+/).map(Number)
    if(poses.length!==360*bodies.length*7 || !poses.every(Number.isFinite)) throw Error('Invalid simulation')
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(poses))
  } finally { busy=false }
}
http.createServer(async(req,res)=>{
  try {
    const path=new URL(req.url,'http://localhost').pathname
    if(req.method==='POST' && path==='/simulate') return await simulate(req,res)
    if(!files.has(path)) return res.writeHead(404).end()
    const bytes=await readFile(new URL(files.get(path),import.meta.url))
    res.writeHead(200,{'Content-Type':path==='/'?'text/html':path.endsWith('.css')?'text/css':'text/javascript'}).end(bytes)
  } catch(e) { console.error(e); res.writeHead(500).end() }
}).listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Tranfusion activo'))
