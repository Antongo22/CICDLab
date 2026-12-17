import {Copy,ChevronLeft,ChevronRight,RotateCcw,Check,ArrowRight} from 'lucide'

// All examples are local to the slide. Only the editor calls the lab runner.
export function setupVisuals({icon,esc,formatCode,progress}){
 const $=id=>document.getElementById(id)
 let move=()=>{}
 const choice=(name,values)=>`<div class="v-choices">${values.map(([k,label])=>`<button data-${name}="${esc(k)}">${esc(label)}</button>`).join('')}</div>`
 const reset=`<button id="vReset" title="Начать сначала" aria-label="Начать сначала">${icon(RotateCcw,17)}</button>`
 const pane=(title,body)=>`<div class="v-pane"><div class="v-caption">${title}${reset}</div>${body}</div>`
 function html(v){
  switch(v.type){
   case 'walk':return `<div class="d-code v-walk"><div class="d-caption">${esc(v.name)}
    <button class="d-compact" id="docCopy" title="Скопировать пример" aria-label="Скопировать пример">${icon(Copy,17)}</button></div>
    <pre>${v.text.split('\n').map((line,i)=>`<span class="v-line" data-line="${i+1}">${formatCode(line)}</span>`).join('')}</pre></div>`
   case 'fix':return `<div class="d-code v-fix">
    <div class="v-path">${esc(v.name)}</div>
    <div class="v-wrong"><b>До исправления</b><pre>${formatCode(v.before)}</pre></div>
    <div class="v-right"><b>После исправления</b><pre>${formatCode(v.after)}</pre></div>
    <div class="v-outcome">${icon(Check,19)}${esc(v.result)}</div></div>`
   case 'pipeline':return pane('Модель выпуска · '+v.name,`<div class="v-body">
     <div class="v-pair">Событие${choice('event',[['pr','Запрос'],['main','Push в main'],['manual','Выпуск']])}</div>
     <div class="v-pair">Тесты${choice('test',[['pass','Успех'],['fail','Ошибка']])}</div>
     <div class="v-strip">${['test','build','deploy'].map((name,i)=>`<div>${name}<b id="vJob${i}"></b></div>`).join(icon(ArrowRight,19))}</div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'progress':{
    const done=progress()
    return `<div class="v-pane"><div class="v-caption">Прогресс на этом компьютере <strong>${done.length} / 15</strong></div><div class="v-body"><div class="v-grid">${Array.from({length:15},(_,i)=>{
     const n=String(i+1).padStart(2,'0'),ok=done.includes(n)
     return `<button data-lesson="${i+1}" class="${ok?'v-done':''}" aria-label="Урок ${n}${ok?', пройден':''}">${n}${ok?icon(Check,16):''}</button>`
    }).join('')}</div><div class="v-hint">Нажмите на номер для перехода к заданию. Скриншот для сдачи сделайте в «Итогах курса».</div></div></div>`
   }
   default:return ''
  }
 }
 function attach(v,openLesson){
  move=()=>{}
  const area=$('docPage')
  const items=attr=>Array.from(area.querySelectorAll('[data-'+attr+']'))
  const mark=(attr,k)=>items(attr).forEach(b=>b.setAttribute('aria-pressed',b.dataset[attr]===String(k)))
  const set=(id,value)=>$(id).textContent=value
  if(v.type==='walk'){
   const steps=v.steps
   let i=0
   area.querySelector('.d-copy').insertAdjacentHTML('beforeend',`<div class="v-stage">
    <div class="v-bar">
    <button id="vPrev" aria-label="Предыдущий шаг" title="Предыдущий шаг (↑)">${icon(ChevronLeft,18)}</button>
    ${steps.map((s,j)=>`<button data-frame="${j}" aria-label="Шаг ${j+1}">${j+1}</button>`).join('')}
    <button id="vNext" aria-label="Следующий шаг" title="Следующий шаг (↓)">${icon(ChevronRight,18)}</button>
    </div>
    <div aria-live="polite" class="v-text"><b id="vLabel"></b> <span id="vExplain"></span></div>
   </div>`)
   function paint(n){
    i=Math.max(0,Math.min(steps.length-1,n))
    const [a,b,c]=steps[i]
    items('line').forEach(line=>line.classList.toggle('marked',+line.dataset.line>=a&&+line.dataset.line<=b))
    set('vLabel',a===b?'Строка '+a:'Строки '+a+'–'+b)
    set('vExplain',c)
    mark('frame',i)
    $('vPrev').disabled=i===0
    $('vNext').disabled=i===steps.length-1
   }
   move=delta=>{paint(i+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const btn of items('frame'))btn.onclick=()=>paint(+btn.dataset.frame)
   for(const line of items('line'))line.onclick=()=>paint(steps.findIndex(([a,b])=>+line.dataset.line>=a&&+line.dataset.line<=b))
   paint(0)
  }
  if(v.type==='pipeline'){
   let event,test
   function paint(){
    mark('event',event);mark('test',test)
    const pass=test==='pass',release=event==='manual',waiting=event==='main'&&v.name==='GitLab'
    const values=[pass?'✓':'×',pass?'✓':'–',!pass?'–':release?'✓':waiting?'Ⅱ':'–']
    values.forEach((value,i)=>{
     const el=$('vJob'+i)
     el.textContent=value
     el.style.color=({'✓':'#169e77','×':'#e0595c','–':'var(--muted)'})[value]||'var(--blue)'
    })
    set('vStatus',!pass?'Тест упал. Сборка и выпуск остановлены.':waiting?'Сборка готова. Ручная job ждёт подтверждения.':release?(v.name==='GitLab'?'Оператор подтвердил deploy в pipeline main.':'Оператор запустил workflow вручную для main.'):'Сборка готова. Условие выпуска не выполнено.')
   }
   for(const el of items('event'))el.onclick=()=>{event=el.dataset.event;paint()}
   for(const el of items('test'))el.onclick=()=>{test=el.dataset.test;paint()}
   $('vReset').onclick=()=>{event='pr';test='pass';paint()}
   $('vReset').click()
  }
  if(v.type==='progress')for(const el of items('lesson'))el.onclick=()=>openLesson(+el.dataset.lesson)
 }
 return {html,attach,move:delta=>move(delta)}
}
