import * as T from 'three'
import {GLTFLoader} from './GLTFLoader.js'

export const assets=new Map()
export const maxScene=32*1024*1024

export function releaseUnused(objects){
  for(const [key,{root}] of assets){
    if(objects.some(o=>o.asset===key))continue
    root.traverse(m=>{
      if(!m.isMesh)return
      m.geometry.dispose()
      for(const mat of [m.material].flat()){
        for(const value of Object.values(mat))if(value?.isTexture)value.dispose()
        mat.dispose()
      }
    })
    assets.delete(key)
  }
}

export async function decode(data){
  if(typeof data!=='string'||!data.startsWith('data:model/gltf-binary;base64,'))throw Error()
  const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))
  const header=new DataView(bytes.buffer)
  if(header.getUint32(0,true)!==0x46546c67 || header.getUint32(4,true)!==2 ||
    header.getUint32(8,true)!==bytes.length)throw Error()
  const json=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+header.getUint32(12,true))))
  if(json.skins?.length || [...json.buffers,...(json.images||[])].some(item=>item.uri))throw Error()
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{
    if(!url.startsWith('blob:'))throw Error()
    return url
  })
  const {scene}=await new GLTFLoader(manager).parseAsync(bytes.buffer,'')
  const bounds=new T.Box3().setFromObject(scene)
  const size=bounds.getSize(new T.Vector3())
  if(!size.toArray().every(x=>Number.isFinite(x)&&x>0))throw Error()
  const root=new T.Group()
  scene.position.sub(bounds.getCenter(new T.Vector3()))
  root.add(scene)
  root.scale.set(1/size.x,1/size.y,1/size.z)
  scene.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
  return {root,data,size:size.toArray().map(x=>T.MathUtils.clamp(x,.1,40))}
}

export async function importModel(file){
  if(file.size>16*1024*1024)throw Error()
  const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve('data:model/gltf-binary;base64,'+reader.result.split(',')[1])
    reader.onerror=reject
    reader.readAsDataURL(file)
  })
  if([...assets.values()].reduce((n,a)=>n+a.data.length,data.length)>maxScene-65536)throw Error()
  const asset=await decode(data)
  const id=T.MathUtils.generateUUID()
  assets.set(id,asset)
  return {asset:id,name:file.name.slice(0,-4).slice(0,40),p:[0,asset.size[1]/2,2.6],
    size:asset.size,color:'#ffffff',dynamic:false,sphere:false}
}

export function instance(obj){
  const group=new T.Group()
  group.add(assets.get(obj.asset).root.clone())
  group.scale.fromArray(obj.size)
  return group
}
