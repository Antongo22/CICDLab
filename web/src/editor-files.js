import {FileCode2,LockKeyhole} from 'lucide'
import {setupFileTree} from './file-tree.js'

export function setupEditorFiles({icon,esc,select}){
 const tree=setupFileTree({icon,esc,select})
 const tabs=document.getElementById('fileTabs')

 // Fit whole tabs around the selection. Only the active tab may need
 // to shorten its label. The tree keeps the complete paths.
 function fit(){
  const buttons=Array.from(tabs.children)
  const active=buttons.findIndex(b=>b.classList.contains('active'))
  if(active<0)return
  // Keep the visible group stable when another tab in it is selected.
  const start=buttons.findIndex(b=>!b.hidden)
  for(const b of buttons)b.hidden=false
  tabs.classList.remove('compact')
  if(tabs.scrollWidth<=tabs.clientWidth)return
  tabs.classList.add('compact')
  if(tabs.scrollWidth<=tabs.clientWidth)return
  const widths=buttons.map(b=>b.getBoundingClientRect().width)
  let left=tabs.getBoundingClientRect().width-widths[active]
  let first=active,last=active
  while(first>start&&widths[first-1]<=left)left-=widths[--first]
  while(last<buttons.length-1&&widths[last+1]<=left)left-=widths[++last]
  while(first>0&&widths[first-1]<=left)left-=widths[--first]
  buttons.forEach((b,i)=>b.hidden=i<first||i>last)
 }
 if(window.ResizeObserver)new ResizeObserver(fit).observe(tabs)
 else window.addEventListener('resize',fit)
 document.fonts?.ready.then(fit)

 function setFiles(lesson,editable,references){
  tree.setFiles(lesson,editable,references)
  const names=[...editable,...Object.keys(references)]
  tabs.innerHTML=names.map(path=>{
   const label=path
   const base=label.lastIndexOf('/')+1
   const folder=base?`<span class="file-dir">${esc(label.slice(0,base))}</span><wbr>`:''
   const locked=Object.hasOwn(references,path)
   const attrs=locked?'class="reference" aria-description="Только чтение"':''
   return `<button title="${esc(path)}" aria-label="${esc(path)}" ${attrs}>${icon(locked?LockKeyhole:FileCode2,locked?14:16)}<span>${folder}${esc(label.slice(base))}</span></button>`
  }).join('')
  names.forEach((name,i)=>tabs.children[i].onclick=()=>select(name))
 }
 function activate(name){
  tree.activate(name)
  for(const tab of tabs.children){
   const current=tab.title===name
   tab.classList.toggle('active',current)
   tab.setAttribute('aria-current',current)
  }
  fit()
 }
 return {setFiles,activate,dismiss:tree.dismiss}
}
