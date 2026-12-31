const panel=document.querySelector('#graph')
const toggle=document.querySelector('#logic')
const names=['Al iniciar','Esperar','Impulso']
const initial=()=>({links:[-1,-1],delay:30,force:[0,8,0],xy:[[25,50],[238,130],[451,210]]})

export function validGraph(g){
  return g===undefined || (g && Array.isArray(g.links)&&g.links.length===2&&
    [-1,1,2].includes(g.links[0])&&[-1,2].includes(g.links[1])&&
    Number.isInteger(g.delay)&&g.delay>=0&&g.delay<360&&
    Array.isArray(g.force)&&g.force.length===3&&g.force.every(n=>Number.isFinite(n)&&Math.abs(n)<=100)&&
    Array.isArray(g.xy)&&g.xy.length===3&&g.xy.every(pair=>Array.isArray(pair)&&pair.length===2&&
      pair.every(v=>Number.isFinite(v)&&v>=0&&v<=1500)))
}

export function command(o){
  const g=o.graph
  if(!o.dynamic||!g)return [-1,0,0,0]
  const [start,wait]=g.links
  const at=start===2?0:start===1&&wait===2?g.delay:-1
  return [at,...g.force]
}

export function closeGraph(){
  panel.hidden=true
  toggle.classList.remove('active')
}
export function graphFor(obj,locked){
  toggle.disabled=locked
  toggle.onclick=()=>{
    if(!panel.hidden)return closeGraph()
    panel.hidden=false
    toggle.classList.add('active')
    render(obj)
  }
  if(locked)closeGraph()
  else if(!panel.hidden)render(obj)
}

function render(obj){
  panel.innerHTML='<div class="graphHead"><strong></strong><button>Conectar cadena</button><button>Desconectar</button><button>Volver a 3D</button></div><p></p><div class="board"><svg></svg></div>'
  panel.querySelector('strong').textContent=obj.name
  const info=panel.querySelector('p')
  if(!obj.dynamic){
    info.textContent='Selecciona un cuerpo dinámico o cambia el tipo en el inspector.'
    panel.querySelectorAll('button').forEach(b=>b.disabled=true)
    const back=panel.querySelector('button:last-child')
    back.disabled=false
    back.onclick=closeGraph
    return
  }
  const g=obj.graph??=initial()
  const board=panel.querySelector('.board')
  const [connect,clear,back]=panel.querySelectorAll('button')
  let pending=-1
  back.onclick=closeGraph
  connect.onclick=()=>{g.links=[1,2];pending=-1;draw()}
  clear.onclick=()=>{g.links=[-1,-1];pending=-1;draw()}
  function draw(){
    const at=command(obj)[0]
    info.textContent=pending>=0?'Elige la entrada de un nodo posterior.':
      (at<0?'Sin acción':'Impulso a los '+(at/60).toFixed(2)+' s')+' · Conecta una salida derecha con una entrada izquierda.'
    board.querySelector('svg').innerHTML=g.links.map((to,i)=>{
      if(to<0)return ''
      const [x,y]=g.xy[i], [u,v]=g.xy[to]
      return '<path d="M'+(x+166)+' '+(y+22)+' C'+(x+235)+' '+(y+22)+' '+(u-70)+' '+(v+22)+' '+u+' '+(v+22)+'"/>'
    }).join('')
    board.querySelectorAll('.out').forEach((port,i)=>port.classList.toggle('chosen',pending===i))
  }
  names.forEach((name,i)=>{
    const node=document.createElement('article')
    board.append(node)
    const [x,y]=g.xy[i]
    node.style.left=x+'px'
    node.style.top=y+'px'
    node.innerHTML='<h4>'+name+'</h4>'
    const handle=node.firstChild
    handle.onpointerdown=e=>{
      handle.setPointerCapture(e.pointerId)
      const dx=e.clientX-g.xy[i][0],dy=e.clientY-g.xy[i][1]
      handle.onpointermove=ev=>{
        if(!handle.hasPointerCapture(ev.pointerId))return
        const a=Math.max(12,Math.min(1500,ev.clientX-dx))
        const b=Math.max(0,Math.min(1500,ev.clientY-dy))
        g.xy[i]=[a,b]
        node.style.left=a+'px'
        node.style.top=b+'px'
        draw()
      }
    }
    function port(kind,action){
      const button=document.createElement('button')
      button.className=kind
      button.title=(kind==='out'?'Salida · ':'Entrada · ')+name
      button.onclick=action
      node.append(button)
    }
    if(i<2)port('out',()=>{pending=pending===i?-1:i;draw()})
    if(i>0)port('in',()=>{
      if(pending>=0&&pending<i){
        g.links=g.links.map(n=>n===i?-1:n)
        g.links[pending]=i
      }else if(pending===-1)g.links=g.links.map(n=>n===i?-1:n)
      pending=-1
      draw()
    })
    function number(label,value,min,max,save){
      const row=document.createElement('label')
      row.textContent=label
      const input=document.createElement('input')
      Object.assign(input,{type:'number',min,max,value,step:i===1?1:.1})
      input.onchange=()=>{
        let n=Math.max(min,Math.min(max,Number(input.value)))
        if(i===1)n=Math.round(n)
        input.value=n
        save(n)
        draw()
      }
      row.append(input)
      node.append(row)
    }
    if(i===1)number('Pasos',g.delay,0,359,v=>g.delay=v)
    if(i===2)g.force.forEach((f,j)=>number('XYZ'[j]+' (N·s)',f,-100,100,v=>g.force[j]=v))
  })
  draw()
}
