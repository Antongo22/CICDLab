import {describeTreePath} from './file-tree-guide.js'

// Use the viewport rather than the editor as the boundary, even with a floating tree.
function position(tip,button){
 const rect=button.getBoundingClientRect(),v=window.visualViewport
 const gap=10,x=(v?.offsetLeft||0)+gap,y=(v?.offsetTop||0)+gap
 const width=(v?.width||innerWidth)-2*gap,height=(v?.height||innerHeight)-2*gap
 tip.style.maxWidth=width+'px'
 tip.style.maxHeight=height+'px'
 const w=tip.offsetWidth,h=tip.offsetHeight
 let left=rect.right+gap,top=rect.top+(rect.height-h)/2
 if(left+w>x+width){
  left=rect.left-gap-w
  if(left<x){
   left=rect.left
   const above=rect.top-y-gap,below=y+height-rect.bottom-gap
   if(above>below)top=rect.top-gap-h
   else top=rect.bottom+gap
  }
 }
 tip.style.left=Math.max(x,Math.min(left,x+width-w))+'px'
 tip.style.top=Math.max(y,Math.min(top,y+height-h))+'px'
}

export function setupTreeHelp(panel,esc){
 // Keep the descriptions available to assistive technology before focus arrives.
 const portal=document.createElement('div')
 document.body.append(portal)
 let active,timer,press,held
 function setLesson(lesson){
  dismiss()
  portal.innerHTML=Array.from(panel.querySelectorAll('[data-path]'),(button,i)=>{
   const path=button.dataset.path,id='treeHelp'+i
   const guide=describeTreePath(path,lesson)
   if(!guide)return ''
   const [title,description,example]=guide
   button.setAttribute('aria-describedby',id)
   return `<div id="${id}" class="tree-help" role="tooltip" hidden>
    <div class="tree-help-path">${esc(path)}${button.hasAttribute('aria-description')?' · '+esc(button.getAttribute('aria-description')):''}</div>
    <strong>${esc(title)}</strong>
    <div>${esc(description)}</div>
    ${example?'<code>'+esc(example)+'</code>':''}
   </div>`
  }).join('')
 }
 function dismiss(){
  clearTimeout(timer)
  press=null
  if(!active)return false
  active.hidden=true
  active=null
  return true
 }
 function show(button){
  dismiss()
  if(!button.getClientRects().length)return
  active=document.getElementById(button.getAttribute('aria-describedby'))
  if(!active)return
  active.hidden=false
  position(active,button)
 }
 const row=e=>e.target.closest('[data-path]')
 panel.addEventListener('pointerover',e=>{
  const button=row(e)
  if(e.pointerType==='touch'||!button||button.contains(e.relatedTarget))return
  const swap=!!active
  dismiss()
  timer=setTimeout(()=>show(button),swap?60:320)
 })
 panel.addEventListener('pointerout',e=>{
  const button=row(e)
  if(e.pointerType==='touch'||!button||button.contains(e.relatedTarget))return
  clearTimeout(timer)
  // Allow the pointer to cross the gap to the description.
  if(active)timer=setTimeout(dismiss,140)
 })
 portal.onpointerenter=()=>clearTimeout(timer)
 portal.onpointerleave=e=>{if(e.pointerType!=='touch')dismiss()}
 panel.addEventListener('focusin',e=>{
  const button=row(e)
  if(button?.matches(':focus-visible'))show(button)
 })
 panel.addEventListener('focusout',e=>{
  if(!held||e.relatedTarget!==held)dismiss()
 })

 // Touch users can inspect a file without opening it or folding a folder.
 document.addEventListener('pointerdown',e=>{
  held=null
  if(portal.contains(e.target))return
  dismiss()
  const button=row(e)
  if(!button||!panel.contains(button)||e.pointerType!=='touch')return
  press=e
  timer=setTimeout(()=>{held=button;show(button)},500)
 },true)
 panel.addEventListener('pointermove',e=>{
  if(press&&Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>9)dismiss()
 })
 panel.addEventListener('pointerup',()=>{if(press)dismiss()})
 panel.addEventListener('pointercancel',dismiss)
 panel.addEventListener('contextmenu',e=>{if(press||held)e.preventDefault()})
 panel.addEventListener('click',e=>{
  if(held&&held===row(e)&&(e.detail||e.pointerType==='touch')){
   e.preventDefault()
   e.stopPropagation()
   held=null
  }else dismiss()
 },true)
 window.addEventListener('blur',dismiss)
 window.addEventListener('resize',dismiss)
 window.visualViewport?.addEventListener('resize',dismiss)
 window.addEventListener('scroll',e=>{
  if((!active&&!press)||portal.contains(e.target))return
  const focus=document.activeElement
  if(active&&focus?.getAttribute('aria-describedby')===active.id&&focus.matches(':focus-visible')&&focus.getClientRects().length){
   const row=focus.getBoundingClientRect(),box=panel.getBoundingClientRect()
   if(row.bottom<Math.max(0,box.top)||row.top>Math.min(innerHeight,box.bottom))return dismiss()
   position(active,focus)
  }else dismiss()
 },true)
 return {setLesson,dismiss,contains:element=>portal.contains(element)}
}
