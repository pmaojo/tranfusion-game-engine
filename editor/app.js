import {graphFor,command,validGraph} from './graph.js'
import {assets,decode,importModel,instance,maxScene,releaseUnused} from './models.js'
import * as T from 'three'
import {OrbitControls} from './OrbitControls.js'
import {TransformControls} from './TransformControls.js'
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js'

const $ = id=>document.getElementById(id)
let dirty=true
const view=$('view'), scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.05,500)
const surface=document.createElement('canvas')
const context=surface.getContext('webgl2',{antialias:true,alpha:true})
const renderer=context ? new T.WebGLRenderer({canvas:surface,context,alpha:true}) :
  new (await import('./SVGRenderer.js')).SVGRenderer()
if(!context){
  renderer.setClearColor(0x303b4b)
  document.querySelector('.badge').textContent='PERSPECTIVA · SVG'
  $('capture').title='Exportar fotograma SVG'
}
const canvas=renderer.domElement
view.append(canvas)
if(!context)canvas.style.pointerEvents="auto"
if(context){
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
}
const orbit=new OrbitControls(camera,canvas)
orbit.minDistance=2
orbit.maxDistance=200
function home(){
  camera.position.set(9,8,13)
  orbit.target.set(0,1.35,0)
  orbit.update()
}
$('home').onclick=home
home()
new ResizeObserver(()=>{
  camera.aspect=view.clientWidth/view.clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(view.clientWidth,view.clientHeight,false)
  invalidate()
}).observe(view)
const grid=new T.GridHelper(100,100,0x849ab2,0x778698)
grid.position.y=-.02
grid.material.transparent=true
grid.material.opacity=.27
const ambient=new T.HemisphereLight(0xe4f1ff,0xa7acbc,1.75)
scene.add(grid,ambient)
$('grid').onclick=()=>invalidate() || $('grid').classList.toggle('active',grid.visible=!grid.visible)
const sun=new T.DirectionalLight(0xfff1de,2.4)
sun.position.set(5,11,6)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.018
scene.add(sun)
for(const [id,light] of [['sun',sun],['ambient',ambient]]){
  $(id).oninput=()=>{light.intensity=+$(id).value;invalidate()}
}
const gizmo=new TransformControls(camera,canvas)
gizmo.setSize(.76)
const outline=new T.BoxHelper(new T.Object3D(),0x78ffdd)
scene.add(gizmo.getHelper(),outline)
let moving=true, selected=1, meshes=[], frames=null, tick=0, running=false, start=0, loading=false
const body=(name,p,size,color,dynamic=true,sphere=false)=>({name,p,size,color,dynamic,sphere})
let objects=[
  body('Plataforma',[0,-.25,0],[10,.5,8],'#677993',false),
  body('Impacto',[0,4.6,0],[1.65,1.65,1.65],'#ff713e',true,true),
  body('Columna A',[-1.45,1,0],[1.2,2,1.55],'#29c8af'),
  body('Columna B',[1.45,1,0],[1.2,2,1.55],'#29c8af'),
  body('Dintel',[0,2.25,0],[4.4,.5,1.55],'#e1ebff'),
  body('Bloque 01',[-3.4,.6,1.65],[1.2,1.2,1.2],'#ff814c'),
  body('Bloque 02',[3.35,.65,-1.7],[1.3,1.3,1.3],'#99a9ff'),
  body('Bloque 03',[3.3,2,-1.68],[1.3,1.3,1.3],'#c6cfff'),
  body('Esfera',[2.7,.55,2],[1.1,1.1,1.1],'#ffaf45',true,true)
]
const axes=[]
for(const [key,title] of [['p','Posición (m)'],['size','Tamaño (m)']]){
  const row=document.createElement('div')
  row.className='row'
  $('axes').insertAdjacentHTML('beforeend','<div class="caption">'+title+'</div>')
  $('axes').append(row)
  for(let i=0;i<3;i++){
    const label=document.createElement('label')
    label.innerHTML='<b style="color:'+['#ff868b','#61e8ad','#82b2ff'][i]+'">'+'XYZ'[i]+'</b><input type="number" step="0.1">'
    row.append(label)
    const input=label.lastChild
    input.setAttribute('aria-label',title+' '+'XYZ'[i])
    axes.push({input,key,i})
    input.onchange=()=>{
      const obj=objects[selected]
      if(Number.isFinite(input.valueAsNumber)){
        const value=bound(input.valueAsNumber,key)
        if(obj.sphere && key==='size') obj.size.fill(value)
        else obj[key][i]=value
      }
      rebuild()
    }
  }
}
function bound(x,key){return key==='p'?T.MathUtils.clamp(x,-100,100):T.MathUtils.clamp(x,.1,40)}
function updateAxes(){
  for(const {input,key,i} of axes) input.value=+objects[selected][key][i].toFixed(3)
}
function select(index){
  invalidate()
  selected=index
  const obj=objects[index]
  graphFor(obj,!!frames||loading)
  $('name').value=obj.name
  $('color').value=obj.color
  $('color').disabled=!!obj.asset
  $('type').value=+obj.dynamic
  $('delete').disabled=objects.length===1
  updateAxes()
  ;[...$('tree').children].forEach((el,i)=>el.classList.toggle('active',i===index))
  if(moving && !frames && !loading) gizmo.attach(meshes[index])
  else gizmo.detach()
  outline.setFromObject(meshes[index])
}
function rebuild(){
  gizmo.detach()
  for(const m of meshes){scene.remove(m);m.geometry?.dispose();m.material?.dispose()}
  releaseUnused(objects)
  $('tree').replaceChildren()
  $('count').textContent=objects.length
  meshes=objects.map((obj,i)=>{
    let m
    if(obj.asset)m=instance(obj)
    else {
    const geometry=obj.sphere?new T.SphereGeometry(obj.size[0]/2,context?48:20,context?32:12):
      context ? new RoundedBoxGeometry(...obj.size,3,.055) : new T.BoxGeometry(...obj.size)
    m=new T.Mesh(geometry,new T.MeshStandardMaterial({color:obj.color,roughness:.48}))
    }
    m.position.fromArray(obj.p)
    m.castShadow=m.receiveShadow=true
    scene.add(m)
    const el=document.createElement('button')
    el.innerHTML='<i data-lucide="'+(obj.sphere?'circle':'box')+'"></i><span></span>'
    el.lastChild.textContent=obj.name
    el.firstChild.style.color=obj.color
    el.onclick=()=>select(i)
    $('tree').append(el)
    return m
  })
  lucide.createIcons()
  select(selected)
}
$('name').onchange=e=>{objects[selected].name=e.target.value.trim()||'Objeto';rebuild()}
$('color').oninput=e=>{
  invalidate()
  objects[selected].color=e.target.value
  meshes[selected].material.color.set(e.target.value)
  $('tree').children[selected].firstChild.style.color=e.target.value
}
$('type').onchange=e=>{objects[selected].dynamic=e.target.value==='1';select(selected)}
function add(obj){
  if(objects.length>=32){$('status').textContent='Máximo de 32 objetos';return}
  selected=objects.push(obj)-1
  rebuild()
}
$('box').onclick=()=>add(body('Caja',[0,3,2],[1,1,1],'#5cdaca'))
$('ball').onclick=()=>add(body('Esfera',[0,3,2],[1,1,1],'#ff8352',true,true))
$('copy').onclick=()=>{
  const obj=structuredClone(objects[selected])
  obj.name=(obj.name.slice(0,34)+' copia')
  obj.p[0]=bound(obj.p[0]+obj.size[0]+.1,'p')
  add(obj)
}
$('delete').onclick=()=>{objects.splice(selected,1);selected=Math.min(selected,objects.length-1);rebuild()}
for(const id of ['move','pick']) $(id).onclick=()=>{
  moving=id==='move'
  $('move').classList.toggle('active',moving)
  $('pick').classList.toggle('active',!moving)
  select(selected)
}
gizmo.addEventListener('dragging-changed',e=>orbit.enabled=!e.value)
gizmo.addEventListener('objectChange',()=>{
  const m=meshes[selected]
  objects[selected].p=m.position.toArray().map(x=>bound(x,'p'))
  m.position.fromArray(objects[selected].p)
  outline.update()
  updateAxes()
})
let down
canvas.addEventListener('pointerdown',e=>down=gizmo.axis?null:[e.clientX,e.clientY])
canvas.addEventListener('pointerup',e=>{
  if(!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
  const hit=ray.intersectObjects(meshes,true)[0]
  if(hit){
    let target=hit.object
    while(target.parent!==scene)target=target.parent
    select(meshes.indexOf(target))
  }
})
function show(n){
  tick=n
  $('seek').value=n
  $('time').textContent=(n/60).toFixed(2)
  meshes.forEach((m,i)=>{
    const offset=((n-1)*objects.length+i)*7
    if(n){m.position.fromArray(frames,offset);m.quaternion.fromArray(frames,offset+3)}
    else {m.position.fromArray(objects[i].p);m.quaternion.identity()}
  })
  outline.update()
}
function controls(){
  const locked=!!frames||loading
  for(const id of ['fields','import','box','ball','load','move','pick']) $(id).disabled=locked
  $('save').disabled=loading
  $('play').disabled=loading
  $('prev').disabled=$('next').disabled=$('stop').disabled=$('seek').disabled=!frames
  $('play').innerHTML=running?'<i data-lucide="pause"></i>Pausa':'<i data-lucide="play"></i>Play'
  $('status').textContent=loading?'Calculando…':running?'Simulación':frames?'Pausa · Detén para editar':'Edición'
  lucide.createIcons()
  select(selected)
}
$('play').onclick=async()=>{
  if(!frames){
    loading=true
    controls()
    try {
      const response=await fetch('/simulate',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(objects.map(o=>[...o.p,...o.size,+o.dynamic,+o.sphere,...command(o)]))})
      if(!response.ok)throw Error()
      frames=await response.json()
    }catch{
      loading=false
      controls()
      $('status').textContent='Error de simulación. Comprueba el ejecutable de Blood.'
      return
    }
    loading=false
  }
  if(tick===360)show(0)
  running=!running
  start=performance.now()-tick*1000/60
  controls()
}
$('stop').onclick=()=>{running=false;frames=null;show(0);controls()}
$('seek').oninput=e=>{running=false;show(+e.target.value);controls()}
$('import').onclick=()=>$('model').click()
$('model').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file||loading||frames)return
  if(objects.length>=32){$('status').textContent='Máximo de 32 objetos';return}
  loading=true
  controls()
  try{
    add(await importModel(file))
    loading=false
    controls()
    $('status').textContent='GLB importado · Colisión de caja'
  }catch{
    loading=false
    controls()
    $('status').textContent='GLB incompatible o demasiado grande'
  }
}
$('save').onclick=()=>{
  const models=Object.fromEntries([...assets].map(([key,a])=>[key,a.data]))
  const lights=[sun.intensity,ambient.intensity]
  const link=document.createElement('a')
  link.download='laboratorio.tf.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,objects,models,lights},null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
    if(file.size>maxScene)throw Error()
    const data=JSON.parse(await file.text())
    const triple=(a,k)=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&bound(x,k)===x)
    if(data.version!==1||!Array.isArray(data.objects)||!data.objects.length||data.objects.length>32||
      !data.objects.every(o=>typeof o.name==='string'&&o.name.length<=40&&typeof o.dynamic==='boolean'&&
        typeof o.sphere==='boolean'&&typeof o.color==='string'&&/^#[a-f0-9]{6}$/i.test(o.color)&&
        validGraph(o.graph)&&triple(o.p,'p')&&triple(o.size,'size')&&(!o.sphere||o.size.every(x=>x===o.size[0]))))throw Error()
    if(loading||frames)return
    const lights=data.lights??[2.4,1.75]
    if(!Array.isArray(lights)||lights.length!==2||!lights.every((n,i)=>Number.isFinite(n)&&n>=0&&n<=[6,4][i]))throw Error()
    loading=true
    controls()
    const pending=new Map()
    for(const o of data.objects){
      if(o.asset===undefined)continue
      if(o.sphere||typeof o.asset!=='string'||!/^[-a-f0-9]{36}$/i.test(o.asset))throw Error()
      if(!pending.has(o.asset))pending.set(o.asset,await decode(data.models[o.asset]))
    }
    releaseUnused([])
    pending.forEach((v,k)=>assets.set(k,v))
    $('sun').value=sun.intensity=lights[0]
    $('ambient').value=ambient.intensity=lights[1]
    objects=data.objects
    loading=false
    selected=0
    rebuild()
    controls()
    $('status').textContent='Escena abierta'
  }catch{loading=false;controls();$('status').textContent='Archivo de escena inválido'}
}
rebuild()
function invalidate(){dirty=true}
orbit.addEventListener('change',invalidate)
gizmo.addEventListener('change',invalidate)
requestAnimationFrame(function render(now){
  requestAnimationFrame(render)
  if(!running && !dirty)return
  dirty=false
  if(running){
    const n=T.MathUtils.clamp(Math.floor((now-start)*.06),0,360)
    if(n!==tick)show(n)
    if(n===360){running=false;controls()}
  }
  renderer.render(scene,camera)
})

for(const [id,delta] of [['prev',-1],['next',1]]) {
  $(id).onclick=()=>{
    running=false
    show(T.MathUtils.clamp(tick+delta,0,360))
    controls()
  }
}
// Render the current camera to a PNG without selection or control overlays.
$('capture').onclick=()=>{
  const helper=gizmo.getHelper()
  const visible=[helper.visible,grid.visible,outline.visible]
  try{
    helper.visible=grid.visible=outline.visible=false
    scene.background=new T.Color(0x303b4b)
    renderer.render(scene,camera)
    const link=document.createElement('a')
    link.download='tranfusion-'+String(tick).padStart(3,'0')+(context?'.png':'.svg')
    link.href=context ? canvas.toDataURL('image/png') :
      'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(canvas))
    link.click()
  } finally {
    scene.background=null
    ;[helper.visible,grid.visible,outline.visible]=visible
    invalidate()
  }
}
