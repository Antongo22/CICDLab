import {examplePlatform} from './platform.js'
import samples from './samples.json' with {type:'json'}
import {syntax} from './syntax.js'
import {Check,Copy} from 'lucide'

// One list per lesson and part, one entry per row. A nested array links distant lines.
// Standalone counterexamples and shell commands use their own line numbers.
const targets=[
 [[10,10,10,10],null,[1,2,[3,4],[5,6]],[7,[8,9,10],9,9]],
 [[2,3,4,5]],
 [[[16,21],[6,17],17,18]],
 [[8,9,10,10],[13,14,15,[10,15]]],
 [[5,6,6,6],[12,12,12,13]],
 [[11,12,13,14],[16,20,[13,22],[14,23]]],
 [[17,18,18,[18,19]],[19,19,19,19],[2,2,[2,18],20]],
 [[1,2,2,2]],
 [null,[[5,6,7],6,[6,7],7]],
 [[3,3,3,3],[4,5,8,[6,9]]],
 [[4,5,6,6],[[2,7],7,[6,7],7]],
 [[3,4,4,4],[5,7,8,[7,8]]],
 [[7,8,9,9],[12,13,14,14]],
 [[[3,4,14],15,16,17]],
 []
]
const local={
 'YAML':[2,[1,2,3],[4,5],6],'Пути':[1,1,1,2],'Терминал':[1,1,2,3],
 'Запуск':[[1,2],1,2,1],'Список':[3,3,3,1],'Два условия':[1,2,2,1],
 'Команда':[1,2,3,3],'Правило':[1,2,3,3],'Кнопка':[3,3,3,3],
 'Подготовка':[1,1,2,3],'Выпуск':[[1,2],1,1,2],'Откат':[[1,2],2,3,3]
}
export function linkedCode(n,index){
 const part=syntax[n-1][index],full=targets[n-1][index]
 const title=full?examplePlatform(n)+' · examples/mini/'+String(n).padStart(2,'0')+'.yml':part.where
 const text=full?samples.lessons[n-1].yaml:part.code
 const lines=(full||local[part.tab]||[1,1,1,1]).map(item=>[item].flat())
 return {text,title,lines}
}
export function copyText(button,text,icon){
 button.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(text)
   button.innerHTML=icon(Check,16)
   setTimeout(()=>button.innerHTML=icon(Copy,16),1300)
  }catch{
   const block=button.closest('.d-code')?.querySelector('pre')
   if(!block)return
   const range=document.createRange()
   range.selectNodeContents(block)
   window.getSelection().removeAllRanges()
   window.getSelection().addRange(range)
   button.title='Текст выделен. Скопируй его вручную.'
  }
 }
}
export function linkTable(area,n,index,{icon,esc,formatCode}){
 const {text,title,lines}=linkedCode(n,index)
 const source=area.querySelector('.linked-code')
 source.innerHTML=`<div class="d-code"><div class="d-caption"><span>${esc(title)}</span>
  <button class="d-compact" aria-label="Скопировать код целиком" title="Скопировать код целиком">${icon(Copy,16)}</button></div>
  <pre tabindex="0">${text.trimEnd().split('\n').map((line,i)=>`<span class="v-line" data-src="${i+1}">${formatCode(line)}</span>`).join('')}</pre></div>`
 copyText(source.querySelector('button'),text,icon)
 const rows=area.querySelectorAll('.syntax-table tr:has(td)')
 const block=source.querySelector('pre')
 function paint(k){
  const marks=k<0?lines.flat():lines[k]
  rows.forEach((row,i)=>row.classList.toggle('linked-row',i===k))
  const code=Array.from(block.querySelectorAll('[data-src]'))
  code.forEach(el=>el.classList.toggle('marked',marks.includes(+el.dataset.src)))
  const first=code[Math.min(...marks)-1],last=code[Math.max(...marks)-1]
  if(!first||!last)return
  const top=first.offsetTop,end=last.offsetTop+last.offsetHeight
  if(top<block.scrollTop||end>block.scrollTop+block.clientHeight){
   block.scrollTop=Math.max(0,top-Math.max(8,(block.clientHeight-(end-top))/2))
  }
 }
 rows.forEach((row,i)=>{
  row.tabIndex=0
  row.onpointerenter=row.onfocus=row.onclick=()=>paint(i)
  row.onpointerleave=row.onblur=()=>paint(-1)
 })
 for(const line of block.children){
  const i=lines.findIndex(group=>group.includes(+line.dataset.src))
  if(i>=0){
   line.onpointerenter=line.onclick=()=>paint(i)
   line.onpointerleave=()=>paint(-1)
  }
 }
 paint(-1)
 return ()=>paint(-1)
}
