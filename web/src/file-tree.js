import {filePlatform} from './platform.js'
import {ChevronRight,ChevronsDownUp,ChevronsUpDown,FileCode2,FileCog,FileText,Folder,FolderOpen,FolderTree,LockKeyhole} from 'lucide'
import {setupTreeHelp} from './file-tree-help.js'
import './file-tree.css'

// Only project the lesson's own files and the public references from the API.
// The full project path is for display. The editor and autosave use the original key.
function hierarchy(lesson,editable,references){
 const root=new Map()
 function add(key,locked){
  const path=locked?key:'work/'+lesson+'/'+key
  const parts=path.split('/'),label=parts.pop()
  let folder=root
  for(const name of parts){
   if(!folder.has(name))folder.set(name,new Map())
   folder=folder.get(name)
  }
  folder.set(label,{key,locked})
 }
 for(const name of editable)add(name,false)
 for(const name of Object.keys(references))add(name,true)
 return root
}

export function setupFileTree({icon,esc,select}){
 const $=id=>document.getElementById(id)
 const ide=$('ide'),picker=$('filePicker'),panel=$('fileMenu')
 const tree=$('fileTree'),fold=$('treeFold'),path=$('filePath')
 const files=new Map(),help=setupTreeHelp(panel,esc)
 let docked=false,active
 const current=()=>files.get(active)
 const folders=()=>Array.from(tree.querySelectorAll('[aria-expanded]'))

 function list(branch,prefix=''){
  return '<ul>'+Array.from(branch,([name,item])=>{
   const path=prefix+name
   if(item instanceof Map)return `<li>
    <button class="tree-dir" data-path="${esc(path)}" aria-expanded="true">${icon(ChevronRight,13)}${icon(Folder,16)}${icon(FolderOpen,16)}${esc(name)}</button>
    ${list(item,path+'/')}</li>`
   const [kind,symbol]=name.endsWith('.py')?['template',FileCode2]:name.startsWith('.')?['config',FileCog]:['yaml',FileText]
   const lock=item.locked?'aria-description="Только чтение"':''
   return `<li><button class="tree-file ${kind}" data-file="${esc(item.key)}" data-path="${esc(path)}" aria-label="${esc(path)}" ${lock}>
    ${icon(symbol,15)}<span>${esc(name)}</span>${item.locked?icon(LockKeyhole,13):''}</button></li>`
  }).join('')+'</ul>'
 }
 function expand(button,open){
  button.setAttribute('aria-expanded',open)
  button.nextElementSibling.hidden=!open
 }
 function updateFold(){
  const collapse=folders().every(button=>!button.nextElementSibling.hidden)
  fold.title=collapse?'Свернуть все папки':'Развернуть все папки'
  fold.setAttribute('aria-label',fold.title)
  fold.innerHTML=icon(collapse?ChevronsDownUp:ChevronsUpDown,16)
 }
 fold.onclick=()=>{
  const open=folders().some(button=>button.nextElementSibling.hidden)
  for(const button of folders())expand(button,open)
  updateFold()
 }
 function parentFolder(button){
  return button.closest('ul').previousElementSibling
 }
 function reveal(focus=false){
  const button=current()
  if(!button)return
  for(let parent=parentFolder(button);parent;parent=parentFolder(parent))expand(parent,true)
  updateFold()
  if(panel.hidden)return
  if(focus)button.focus({preventScroll:true})
  const top=button.offsetTop,bottom=top+button.offsetHeight
  if(top<tree.scrollTop)tree.scrollTop=top
  else if(bottom>tree.scrollTop+tree.clientHeight)tree.scrollTop=bottom-tree.clientHeight
 }
 function visible(show){
  if(!show)help.dismiss()
  panel.hidden=!show
  picker.setAttribute('aria-expanded',show)
  picker.title=show?'Скрыть дерево файлов':'Показать дерево файлов'
 }
 function layout(){
  const wide=ide.clientWidth>=680
  if(wide===docked)return
  docked=wide
  ide.classList.toggle('tree-docked',wide)
  visible(wide&&localStorage.getItem('editor.tree')!=='closed')
  if(!panel.hidden)reveal()
 }
 if(window.ResizeObserver)new ResizeObserver(layout).observe(ide)
 else window.addEventListener('resize',layout)
 function open(){
  if(docked)localStorage.removeItem('editor.tree')
  visible(true)
  reveal(true)
 }
 function close(){
  if(docked)localStorage.setItem('editor.tree','closed')
  visible(false)
  picker.focus({preventScroll:true})
 }
 function dismiss(){
  if(help.dismiss())return true
  if(panel.hidden)return false
  if(docked&&!panel.contains(document.activeElement)&&document.activeElement!==picker)return false
  close()
  return true
 }
 picker.onclick=()=>panel.hidden?open():close()
 picker.onkeydown=e=>{
  if(e.key==='ArrowDown'){e.preventDefault();open()}
 }
 path.onclick=open
 function outside(e){
  if(!docked&&!panel.hidden&&!picker.contains(e.target)&&!panel.contains(e.target)&&!help.contains(e.target))visible(false)
 }
 document.addEventListener('pointerdown',outside)
 document.addEventListener('focusin',outside)
 tree.onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  if(button.hasAttribute('aria-expanded')){
   expand(button,button.nextElementSibling.hidden)
   updateFold()
  }else{
   if(!docked)close()
   select(button.dataset.file)
  }
 }
 tree.onkeydown=e=>{
  const button=e.target
  const items=Array.from(tree.querySelectorAll('button')).filter(b=>!b.closest('[hidden]'))
  const i=items.indexOf(button)
  const group=button.nextElementSibling
  let next
  switch(e.key){
   case 'ArrowDown':next=items[(i+1)%items.length];break
   case 'ArrowUp':next=items[(i+items.length-1)%items.length];break
   case 'Home':next=items[0];break
   case 'End':next=items.at(-1);break
   case 'ArrowLeft':
    if(group&&!group.hidden)button.click()
    else next=parentFolder(button)
    break
   case 'ArrowRight':
    if(group?.hidden)button.click()
    else next=group?.querySelector('button')
    break
   default:return
  }
  e.preventDefault()
  next?.focus()
 }

 function setFiles(lesson,editable,references){
  active=null
  files.clear()
  tree.innerHTML=list(hierarchy(lesson,editable,references))
  help.setLesson(lesson)
  for(const button of tree.querySelectorAll('[data-file]'))files.set(button.dataset.file,button)
  picker.innerHTML=icon(FolderTree,17)+'<span>Файлы</span><b>'+files.size+'</b>'+icon(ChevronRight,14)
  picker.setAttribute('aria-label','Дерево файлов задания ('+files.size+')')
  picker.hidden=false
  layout()
  if(!docked)visible(false)
 }
 function activate(name){
  if(name!==active)help.dismiss()
  current()?.removeAttribute('aria-current')
  active=name
  const button=current()
  button.setAttribute('aria-current','true')
  const fullName=button.dataset.path
  const platform=filePlatform(fullName)
  path.title='Показать в дереве файлов · '+fullName+' · '+platform
  path.setAttribute('aria-label',path.title)
  path.innerHTML=fullName.split('/').map(part=>'<span>'+esc(part)+'</span>').join(icon(ChevronRight,13))+
   '<b class="file-platform">'+esc(platform)+'</b>'
  reveal()
 }
 return {setFiles,activate,dismiss}
}
