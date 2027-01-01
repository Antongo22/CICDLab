import {lessonPlatform} from './platform.js'
import {syntax} from './syntax.js'
import {ArrowRight,Search,X} from 'lucide'

// Use the same numbers as the exercise list, independent of the order of theory topics.
const terms={
 '01':'jobs, runs-on, checkout, run, steps',
 '02':'on, push, branches, pull_request',
 '03':'needs, зависимости, граф',
 '04':'strategy, matrix.py, setup-python',
 '05':'env, ROOM, verify, SHA-256',
 '06':'артефакты, upload-artifact, download-artifact',
 '07':'if, github.ref, workflow_dispatch',
 '08':'default, image, script',
 '09':'workflow, rules, CI_PIPELINE_SOURCE',
 '10':'stages, stage, порядок',
 '11':'parallel, matrix, образ, PY',
 '12':'variables, ROOM, переменные',
 '13':'needs, artifacts, paths, expire_in',
 '14':'when, manual, allow_failure',
 '15':'откат, staging, release, HTTP, FAULT'
}

export function setupLessonPicker({root,icon,esc,course,num,choose}){
 const dialog=document.createElement('dialog')
 dialog.id='docPicker'
 dialog.setAttribute('aria-labelledby','docPickerTitle')
 dialog.innerHTML=`
  <div class="modalHead"><h2 id="docPickerTitle">Презентации уроков</h2>
   <button class="d-compact" aria-label="Закрыть список уроков">${icon(X,18)}</button>
  </div>
  <label>${icon(Search,18)}<input type="search" aria-label="Найти урок" placeholder="Номер, название или термин" autocomplete="off" autofocus></label>
  <div class="picker-list">${course.map(([title],index)=>{
   const id=num(index+1)
   return `<button data-open-lesson="${id}"><span>Урок ${id}<strong>${lessonPlatform(id)}</strong></span><b>${esc(title)}</b>
    <small>${esc(terms[id])}</small>${icon(ArrowRight,16)}</button>`
  }).join('')}</div>
  <p role="status" hidden>Ничего не найдено. Попробуй номер урока или другое слово.</p>`
 root.append(dialog)
 const input=dialog.querySelector('input'),list=dialog.querySelector('.picker-list')
 const rows=Array.from(list.children)
 rows.forEach((row,i)=>row.dataset.terms=syntax[i].map(p=>p.rows.map(r=>r[0]).join(' ')).join(' '))
 const normalize=s=>s.toLowerCase().replaceAll('ё','е').trim()
 const close=()=>{if(dialog.open)dialog.close()}
 dialog.querySelector('.modalHead button').onclick=close
 for(const row of rows)row.onclick=()=>{
  close()
  choose(row.dataset.openLesson)
 }
 function filter(){
  const query=normalize(input.value)
  const words=query.split(/\s+/)
  for(const row of rows){
   const text=normalize(row.textContent+' '+row.dataset.terms)
   const platform=normalize(row.querySelector('strong').textContent)
   if(query==='github'||query==='gitlab'){
    row.hidden=!platform.includes(query)
    continue
   }
   row.hidden=/^\d+$/.test(query)?+row.dataset.openLesson!==+query:!words.every(word=>text.includes(word))
  }
  dialog.querySelector('p').hidden=rows.some(row=>!row.hidden)
  list.scrollTop=0
 }
 input.oninput=filter
 function open(id){
  input.value=''
  filter()
  for(const row of rows)row.setAttribute('aria-current',row.dataset.openLesson===id?'page':'false')
  dialog.showModal()
  input.focus()
  list.querySelector('[aria-current=page]')?.scrollIntoView?.({block:'center'})
 }
 function key(e){
  if(!dialog.open)return false
  const visible=rows.filter(row=>!row.hidden)
  if(e.key==='Escape')close()
  else if(e.key==='Enter'&&e.target===input)visible[0]?.click()
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   const index=visible.indexOf(e.target)
   const next=e.key==='ArrowDown'?Math.min(index+1,visible.length-1):index-1
   const target=visible[next]||input
   target.focus()
  }else return true
  e.preventDefault()
  e.stopImmediatePropagation()
  return true
 }
 return {open,close,key}
}
