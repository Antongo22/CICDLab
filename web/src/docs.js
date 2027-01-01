import './docs.css'
import {linkTable} from './linked-code.js'
import {setupLessonView} from './lesson-view.js'
import {setupLessonPicker} from './lesson-picker.js'
import {chapters,full,lessonPlan,sections,address} from './deck.js'
import {setupVisuals} from './visuals.js'
import {syntax} from './syntax.js'
import {terms} from './terms.js'
import './visuals.css'
import {course} from './course'
import {BookA,Clock3,Presentation,BookOpenText,Maximize,Minimize,PanelLeft,ArrowLeft,ArrowRight,X,CircleHelp,CircleCheck,SquareTerminal,Network,Bell,User,Lock,FileText,ListTree,Server,Laptop,Code2,Play,NotebookPen,Copy,Check} from 'lucide'

const symbols={laptop:Laptop,server:Server,list:ListTree,code:Code2,file:FileText,terminal:SquareTerminal,check:CircleCheck,network:Network,bell:Bell,user:User,lock:Lock,play:Play}
const num=i=>String(i).padStart(2,'0')

export function setupDocs({icon,esc,openLesson,current,progress,results}){
 const $=id=>document.getElementById(id)
 const root=$('docs'),open=$('openDocs')
 const button=(id,svg,label,cls='')=>`<button id="${id}" class="${cls}" title="${label}" aria-label="${label}">${icon(svg,18)}<span>${label}</span></button>`
 const compact=(id,svg,label)=>button(id,svg,label,'d-compact')
 let pages=full,pos=0,show=false,revealed=false,notes=true,returnTo=null,resume=null,detour=null
 const entry=()=>pages[pos]
 const chapter=()=>chapters[entry().chapter]
 const paced=()=>pages===lessonPlan
 const url=()=>paced()?'#'+(show?'class':'plan')+'/'+(pos+1):'#'+(show?'show':'docs')+'/'+address(entry())
 const practiceNumber=()=>entry().id==='home'?course.findIndex((_,i)=>!progress().includes(num(i+1)))+1:entry().lesson
 const visuals=setupVisuals({icon,esc,formatCode,progress})
 const focus=id=>$(id)?.focus({preventScroll:true})
 open.innerHTML=icon(Presentation,18)+'<span>Документация</span>'
 root.innerHTML=`
  <div class="d-head">
    ${compact('docMenu',PanelLeft,'Содержание')}
    <div class="d-brand"><img src="/mark.svg" width="30" height="30" alt="">CI/CD<span>Lab</span></div>
    <div class="d-breadcrumb">Документация</div>
    <div class="d-actions">
     ${button('docClass',Clock3,'Лекция на пару','secondary')}
     ${button('docPresent',Presentation,'Начать показ','primary')}
     ${button('docRead',BookOpenText,'К чтению')}
     ${compact('docFull',Maximize,'На весь экран (F)')}
     ${compact('docClose',X,'Закрыть документацию')}
    </div>
  </div>
  <div id="docTopics" aria-label="Содержание лекций" role="navigation"></div>
  <button id="docShade" aria-label="Скрыть содержание"></button>
  <div class="d-work">
    <div class="d-top">
     <div class="d-context"><button id="docLessons" aria-haspopup="dialog" aria-controls="docPicker">${icon(ListTree,17)}Все уроки</button><div id="docTopic"></div></div>
     <div id="docSteps"></div>
    </div>
    <div id="docScroll">
     <div id="docPage" tabindex="-1" aria-labelledby="slideTitle"></div>
    </div>
    <div class="d-foot">
     ${button('docPractice',Code2,'К практике')}
     ${button('docParse',FileText,'Разбор синтаксиса')}
     ${button('docOutput',SquareTerminal,'Запуск и вывод')}
     ${button('docTheory',BookOpenText,'Теория')}
     ${button('docTerms',BookA,'Словарь')}
     ${button('docToggleNotes',NotebookPen,'Пояснение')}
     <div class="d-shortcuts"><kbd>←</kbd><kbd>→</kbd> Слайды <span id="docStepKeys"><kbd>↑</kbd><kbd>↓</kbd> Шаги</span> <kbd>A</kbd> Ответ <span id="docFullKeys"><kbd>F</kbd> Весь экран</span></div>
     <div class="d-nav">
       ${compact('docPrev',ArrowLeft,'Предыдущий слайд (←)')}
       <span id="docCounter" aria-live="polite"></span>
       ${compact('docNext',ArrowRight,'Следующий слайд (→)')}
     </div>
     <div id="docLine"></div>
    </div>
  </div>
  <dialog id="syntaxDialog" aria-labelledby="syntaxTitle">
   <div class="modalHead"><h2 id="syntaxTitle">Разбор синтаксиса</h2>
    <select id="syntaxLesson" aria-label="Тема разбора">${course.map(([title],i)=>`<option value="${i+1}">${num(i+1)} · ${esc(title)}</option>`).join('')}</select>
    <button class="secondary" id="syntaxOutput">Запуск и вывод</button>
    ${compact('syntaxClose',X,'Закрыть разбор')}
   </div>
   <div id="syntaxBody"></div>
  </dialog>
  <dialog id="docDictionary" aria-labelledby="termTitle">
   <div class="modalHead"><h2 id="termTitle">Словарь CI/CD</h2>${compact('termClose',X,'Закрыть словарь')}</div>
   <input type="search" id="termSearch" aria-label="Найти термин" placeholder="Поиск по названию и объяснению" autocomplete="off">
   <div id="termList"></div>
  </dialog>`

 $('lessonSlides').innerHTML=icon(Presentation,16)+'<span class="long">Презентация урока</span><span class="short">Слайды</span>'
 $('lessonSlides').onclick=()=>{detour=null;openFull(num(current()),1,true,true)}
 const picker=setupLessonPicker({root,icon,esc,course,num,choose:id=>{
  if(paced())detour={pos,show}
  openFull(id,1,show)
 }})
 $('docLessons').onclick=()=>picker.open(num(entry().lesson))
 const viewer=setupLessonView({root,icon,esc,formatCode})
 $('docOutput').onclick=()=>viewer.open(entry().lesson,'output')
 $('docTheory').onclick=()=>viewer.open(entry().lesson,'theory')
 $('syntaxOutput').onclick=()=>viewer.open(+$('syntaxLesson').value,'output')
 $('docOutput').title='Запуск и вывод · файлы и Bash (B)'
 $('docParse').title='Разбор синтаксиса (S)'
 $('docTheory').title='Открыть теорию урока (T)'
 const normalize=text=>text.toLowerCase().replaceAll('ё','е')
 const dictionary=terms.map(([name,definition,keys])=>({
  keys:keys.map(normalize),text:normalize([name,definition,...keys].join(' ')),
  html:`<dt>${esc(name)}</dt><dd>${esc(definition)}</dd>`
 }))
 function showTerms(){
  const query=normalize($('termSearch').value.trim())
  const page=normalize($('docPage').querySelector('.d-slide').textContent+' '+$('docNotes').textContent)
  const related=[],other=[]
  for(const term of dictionary){
   if(query&&!term.text.includes(query))continue
   const list=term.keys.some(key=>page.includes(key))?related:other
   list.push(term.html)
  }
  const group=(title,rows)=>rows.length?`<h3>${title}</h3><dl>${rows.join('')}</dl>`:''
  $('termList').innerHTML=group('К этому слайду',related)+group(related.length?'Другие термины':'Термины курса',other)||
   '<p>Совпадений нет. Попробуй ввести часть слова.</p>'
  $('termList').scrollTop=0
 }
 $('docTerms').title='Словарь (G)'
 $('docTerms').onclick=()=>{
  $('termSearch').value=''
  showTerms()
  $('docDictionary').showModal()
  focus('termSearch')
 }
 $('termSearch').oninput=showTerms
 $('termClose').onclick=()=>$('docDictionary').close()

 function formatCode(text){
  return text.split('\n').map(line=>{
   if(line.trim().startsWith('#'))return '<i>'+esc(line)+'</i>'
   const key=line.match(/^(\s*(?:- )?[\w.-]+:)(.*)$/)
   const part=(key?key[2]:line).split(/(\$\{\{.*?\}\}|\$\{PY\}|\$CI_[A-Z_]+|github\.(?:ref|event_name)|==|&&|@v\d+)/g).map((token,i)=>i%2?`<em>${esc(token)}</em>`:esc(token)).join('')
   return (key?'<b>'+esc(key[1])+'</b>':'')+part
  }).join('\n')
 }
 function fragments(n){
  return `<div class="v-choices syntax-parts"><button class="part-prev" aria-label="Предыдущий фрагмент">↑</button><span class="part-count"></span><button class="part-next" aria-label="Следующий фрагмент">↓</button></div><div class="v-choices syntax-parts part-list"  role="group" aria-label="Фрагмент">${syntax[n-1].map(({tab},i)=>
   `<button data-part="${i}" aria-pressed="false">${esc(tab)}</button>`).join('')}</div>`
 }
 function bindParts(area,n,initial=0){
  const buttons=area.querySelectorAll('[data-part]')
  let selected=initial
  function select(index){
   selected=index
   const {where,code,out,rows}=syntax[n-1][index]
   const counter=area.querySelector('.part-count')
   counter.textContent=(index+1)+' из '+buttons.length
   area.querySelector('.part-prev').disabled=index===0
   area.querySelector('.part-next').disabled=index===buttons.length-1
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
   area.querySelector('.syntax-table').innerHTML=visual({type:'table',rows:[['Запись','Как читать'],...rows]})
   linkTable(area,n,index,{icon,esc,formatCode})
   area.querySelector('.syntax-code').innerHTML=`<div class="d-code"><div class="d-caption">${esc(where)}</div>
    <pre>${formatCode(code)}</pre><div class="d-out">${syntax[n-1][index].tab==='Журнал'?'Строки журнала':'Результат'}</div><pre>${esc(out)}</pre></div>`
  }
  area.querySelector('.part-prev').onclick=()=>select(selected-1)
  area.querySelector('.part-next').onclick=()=>select(selected+1)
  buttons.forEach((b,i)=>b.onclick=()=>select(i))
  select(initial)
 }
 const dialog=$('syntaxDialog')
 function showSyntax(n,part){
  $('syntaxLesson').value=String(n)
  $('syntaxBody').innerHTML='<div class="syntax-controls">'+fragments(n)+'</div><div class="syntax-pair"><div class="linked-code"></div><div class="syntax-table"></div></div><div class="syntax-code" hidden></div>'
  bindParts($('syntaxBody'),n,Math.max(0,syntax[n-1].findIndex(x=>x.tab===part)))
  $('syntaxBody').scrollTop=0
 }
 $('syntaxLesson').onchange=e=>showSyntax(+e.target.value)
 $('syntaxClose').onclick=()=>dialog.close()
 $('docParse').onclick=()=>{
  const page=entry()
  const selected=$('docPage').querySelector('[data-part][aria-pressed=true]')
  const part=selected?.textContent||page.syntaxPart||defaultPart(page)
  dialog.showModal()
  showSyntax(page.lesson,part)
  focus('syntaxClose')
 }
 function defaultPart(page){
  const step=Number($('docPage').querySelector('[data-frame][aria-pressed=true]')?.dataset.frame)+1
  if(page.visual.type==='walk' && page.id==='01')return step<=6?'Сценарий':'Шаги'
  if(page.visual.type==='walk' && page.id==='08')return step<=2?'Образ':'Команда'
  if(page.visual.type==='walk'){
   const byLine={
    4:step>3?'Подстановка':'Матрица',5:'Файлы',6:'Получение',7:step===6?'Кнопка':'Условие',
    9:step>2?'Сравнения':'Правило',10:step>1?'Участники':'Порядок',11:step>4?'Тег':'Копии',
    12:step>2?'Две команды':'Значение',13:'Получить',15:step>2?'Откат':'Выпуск'
   }
   return byLine[page.lesson]
  }
  if(page.key===2)return ({4:'Подстановка',7:'Кнопка',8:'Команда',11:'Тег',15:'Выпуск'})[page.lesson]
  if(page.key===6)return 'Журнал'
  if(page.key===7)return ({2:'Запуск',4:'Подстановка',6:'Получение',7:'Кнопка',9:'Источники',11:'Тег',13:'Получить',14:'Кнопка',15:'Сбой'})[page.lesson]
 }
 function visual(v){
  if(v.type==='syntax')return `<div class="v-choices syntax-tabs">
    <button aria-pressed="true" aria-controls="syntaxTable" id="syntaxExplain">Разбор</button>
    <button aria-pressed="false" aria-controls="syntaxCode" id="syntaxExample">Код и вывод</button>
   </div><div class="syntax-table" id="syntaxTable"></div><div class="syntax-code" id="syntaxCode" hidden></div>`
  const widget=visuals.html(v)
  if(widget)return widget
  if(v.type==='flow')return `<ol class="d-flow">${v.steps.map(([symbol,name,detail])=>
   `<li><div>${icon(symbols[symbol],26)}</div><span><b>${esc(name)}</b><small>${esc(detail)}</small></span></li>`).join('')}</ol>`
  if(v.type==='table')return `<div class="d-table"><table>${v.rows.map((row,i)=>{
   const tag=i?'td':'th'
   return '<tr>'+row.map(value=>`<${tag}>${esc(value)}</${tag}>`).join('')+'</tr>'
  }).join('')}</table></div>`
  const demo=v.type==='demo'
  return `<div class="d-code"><div class="d-caption">${icon(demo?SquareTerminal:FileText,17)}
   ${demo?'Терминал · '+esc(v.location||'CICDLab'):esc(v.name)}${compact('docCopy',Copy,demo?'Скопировать команды':'Скопировать пример')}</div>
   ${demo?`<pre>${v.commands.split('\n').map(line=>'<b>❯ </b>'+esc(line)).join('\n')}</pre>
    <div class="d-out">Пример результата</div><pre>${esc(v.result)}</pre>`:`<pre>${formatCode(v.text)}</pre>`}
   </div>`
 }
 function renderMenu(){
  const item=entry()
  if($('docTopics').dataset.mode!==String(paced())){
   $('docTopics').dataset.mode=String(paced())
   $('docTopics').innerHTML=paced()?lessonPlan.map((page,i)=>{
    const part=sections[page.block]
    return (lessonPlan[i-1]?.block!==page.block?`<h3>${part.title} · ${part.minutes} мин</h3>`:'')+
     `<button data-pos="${i}"><span>${num(i+1)}</span>${esc(page.title)}</button>`
   }).join(''):chapters.map(({title,id,section},i)=>(section?`<h3>${section}</h3>`:'')+
    `<button data-topic="${id}"><span>${/^\d+$/.test(id)?id:icon(BookOpenText,15)}</span>${esc(title)}</button>`).join('')
  }
  for(const el of $('docTopics').querySelectorAll('button')){
   const active=paced()?+el.dataset.pos===pos:el.dataset.topic===item.id
   el.setAttribute('aria-current',active?'page':'false')
  }
  const group=full.filter(p=>p.id===item.id)
  $('docTopic').innerHTML=paced()?`<span>Блок ${item.block+1} / ${sections.length}</span> ${esc(sections[item.block].title)}`:
   `<span>${/^\d+$/.test(item.id)?'Урок '+item.id:'Тема'}</span> ${esc(chapter().title)}`
  $('docSteps').innerHTML=paced()?`<span class="d-time">${icon(Clock3,16)} ${item.interval}</span>
   <button id="docDeep">Вся тема ${icon(ArrowRight,15)}</button>`:
   group.map(page=>`<button data-step="${page.key}" aria-current="${page===item?'step':'false'}">${page.tab}</button>`).join('')
  $('docClass').innerHTML=paced()?icon(BookOpenText,17)+'<span>Все темы</span>':
   detour?icon(ArrowLeft,17)+'<span>К лекции</span>':icon(Clock3,17)+'<span>Лекция на пару</span>'
  $('docClass').title=paced()?'Открыть полную версию':detour?'Вернуться к слайду '+(detour.pos+1):'Начать лекцию на 90 минут'
  $('docClass').setAttribute('aria-label',$('docClass').title)
  // The short lecture is the main action. A reference slide can also be presented on its own.
  $('docClass').className=paced()?'secondary':'primary'
  $('docPresent').className=paced()?'primary':'secondary'
  const presentLabel=paced()?'Начать показ':'Показ отсюда'
  $('docPresent').querySelector('span').textContent=presentLabel
  $('docPresent').title=presentLabel
  $('docPresent').setAttribute('aria-label',presentLabel)
  $('docStepKeys').hidden=!['scene','walk'].includes(item.visual.type)
  root.querySelector('.d-breadcrumb').textContent=paced()?'Лекция · 90 мин':'Документация'
  if($('docDeep'))$('docDeep').onclick=()=>expandTopic(show)
  return paced()?chapter().title+' · '+item.tab:item.tab+' · '+num(group.indexOf(item)+1)+' / '+num(group.length)
 }
 function render(){
  const item=entry()
  root.classList.toggle('presenting',show)
  root.classList.toggle('paced',paced())
  root.classList.remove('topicsOpen')
  $('docMenu').setAttribute('aria-expanded','false')
  const kicker=renderMenu()
  $('docPage').innerHTML=`
   <div class="d-slide">
    <div class="d-copy">
     <div class="d-eyebrow"><span></span>${esc(kicker)}</div>
     <h1 id="slideTitle">${esc(item.title)}</h1>
     <p>${esc(item.lead)}</p>
    </div>
    <div class="d-visual">${visual(item.visual)}</div>
   </div>
   <div id="docNotes"><div>${icon(NotebookPen,17)} Пояснение</div><p>${esc(item.notes)}</p></div>
   <div class="d-quiz">
    <div>${icon(CircleHelp,22)}<strong>${esc(item.question)}</strong></div>
    <button id="docReveal" aria-controls="docAnswer"></button>
    <p id="docAnswer" hidden>${esc(item.answer)}</p>
   </div>`
  if(item.visual.type==='syntax'){
   const slide=$('docPage').querySelector('.d-slide')
   slide.classList.add('code-focus')
   slide.insertAdjacentHTML('afterbegin','<div class="syntax-controls">'+fragments(item.lesson)+'</div>')
   slide.querySelector('.d-copy').insertAdjacentHTML('beforeend','<div class="linked-code"></div>')
   bindParts($('docPage'),item.lesson)
   function switchView(code){
    $('syntaxTable').hidden=code
    $('syntaxCode').hidden=!code
    $('syntaxExplain').setAttribute('aria-pressed',!code)
    $('syntaxExample').setAttribute('aria-pressed',code)
   }
   $('syntaxExplain').onclick=()=>switchView(false)
   $('syntaxExample').onclick=()=>switchView(true)
  }
  visuals.attach(item.visual,lesson=>exit(true,lesson))
  $('docReveal').title='Показать или скрыть ответ (A)'
  $('docReveal').onclick=toggleAnswer
  if($('docCopy'))$('docCopy').onclick=async e=>{
   const el=e.currentTarget
   try{
    await navigator.clipboard.writeText(item.visual.text||item.visual.commands)
    el.innerHTML=icon(Check,17)
    setTimeout(()=>el.innerHTML=icon(Copy,17),1600)
   }catch{
    const range=document.createRange()
    range.selectNodeContents(root.querySelector('.d-code pre'))
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(range)
    el.title='Текст выделен. Скопируй его вручную.'
   }
  }
  $('docCounter').innerHTML=`<b>${num(pos+1)}</b> / ${pages.length}`
  $('docPrev').disabled=pos===0
  $('docNext').disabled=pos===pages.length-1
  $('docLine').style.width=(pos+1)/pages.length*100+'%'
  const lesson=practiceNumber()
  const label=lesson?'К практике '+num(lesson):'Итоги курса'
  $('docPractice').querySelector('span').textContent=label
  $('docPractice').setAttribute('aria-label',label)
  document.title=item.title+' · CICDLab'
  updateAnswer()
  updateNotes()
  $('docScroll').scrollTop=0
  const active=$('docTopics').querySelector('[aria-current="page"]')
  if(active.offsetTop<$('docTopics').scrollTop || active.offsetTop+active.offsetHeight>$('docTopics').scrollTop+$('docTopics').clientHeight)
   $('docTopics').scrollTop=active.offsetTop-70
 }
 function updateAnswer(){
  $('docAnswer').hidden=!revealed
  $('docReveal').textContent=revealed?'Скрыть ответ':'Показать ответ'
  $('docReveal').setAttribute('aria-expanded',revealed)
 }
 function toggleAnswer(){
  revealed=!revealed
  updateAnswer()
  if(revealed)$('docAnswer').scrollIntoView?.({block:'nearest'})
 }
 function updateNotes(){
  $('docNotes').hidden=show&&!notes
  $('docToggleNotes').setAttribute('aria-pressed',notes)
 }
 function display(list,i,present,push=false){
  if(!list[i])return
  viewer.close()
  picker.close()
  if(dialog.open)dialog.close()
  if(root.hidden){
   returnTo=document.activeElement
   for(const el of document.querySelectorAll('body > header,body > main,body > aside'))el.inert=true
   document.body.classList.add('docs-open')
   root.hidden=false
  }
  if(!show||!present)notes=true
  pages=list;pos=i;show=present;revealed=false
  if(paced())detour=null
  else localStorage.setItem('docs.last',entry().id+'/'+(entry().key-1))
  if(location.hash!==url())history[push?'pushState':'replaceState'](null,'',url())
  render()
  focus('docPage')
 }
 function jump(i){
  display(pages,i,show)
 }
 function hide(){
  if(root.hidden)return
  viewer.close()
  picker.close()
  if(dialog.open)dialog.close()
  if($('docDictionary').open)$('docDictionary').close()
  if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{})
  root.hidden=true
  show=false
  document.body.classList.remove('docs-open')
  for(const el of document.querySelectorAll('body > header,body > main,body > aside'))el.inert=false
  document.title=course[current()-1][0]+' · CICDLab'
  returnTo?.focus({preventScroll:true})
 }
 function exit(practice,lesson=practiceNumber()){
  if(practice)resume={pages,pos,show,lesson:lesson||current()}
  else {resume=null;detour=null}
  hide()
  history.replaceState(null,'','#'+num(current()))
  if(practice){
   if(lesson)openLesson(lesson)
   else results()
  }
 }
 function openFull(id,key,present=false,push=false){
  const idx=full.findIndex(p=>p.id===id&&p.key===key)
  display(full,idx<0?0:idx,present,push)
 }
 function expandTopic(present){
  detour={pos,show}
  openFull(entry().id,entry().key,present)
 }
 function fromURL(){
  const plan=/^#(class|plan)(?:\/(\d+))?$/.exec(location.hash)
  if(plan){
   const i=Number(plan[2])-1
   display(lessonPlan,lessonPlan[i]?i:0,plan[1]==='class')
   return true
  }
  const match=/^#(docs|show)(?:\/([a-z]+|\d{1,2})(?:\/(\d))?)?$/.exec(location.hash)
  if(!match){hide();return false}
  const id=match[2]
  if(!id)display(full,0,match[1]==='show')
  else openFull(/^\d+$/.test(id)?num(id):id,+match[3]||1,match[1]==='show')
  return true
 }
 function mode(){
  display(pages,pos,!show)
 }
 function menu(){
  const expanded=root.classList.toggle('topicsOpen')
  $('docMenu').setAttribute('aria-expanded',expanded)
  if(expanded)$('docTopics').querySelector('[aria-current=page]').scrollIntoView?.({block:'nearest'})
 }
 async function screen(){
  if(!document.fullscreenEnabled)return
  try{
   if(document.fullscreenElement===root)await document.exitFullscreen()
   else await root.requestFullscreen()
  }catch{
   $('docFull').title='Используй полноэкранный режим браузера'
  }
 }
 $('docToggleNotes').title='Показать или скрыть пояснение (N)'
 $('docFull').hidden=!document.fullscreenEnabled
 $('docFullKeys').hidden=!document.fullscreenEnabled
 document.addEventListener('fullscreenchange',()=>{
  const full=document.fullscreenElement===root
  $('docFull').innerHTML=icon(full?Minimize:Maximize,18)
  $('docFull').title=full?'Выйти из полноэкранного режима (F)':'На весь экран (F)'
  $('docFull').setAttribute('aria-label',$('docFull').title)
 })
 open.onclick=()=>{
  if(resume&&resume.lesson===current()){
   display(resume.pages,resume.pos,resume.show,true)
  }else{
   const saved=localStorage.getItem('docs.last')
   if(saved){
    const [id,last]=saved.split('/')
    openFull(id,+last+1,false,true)
   }else display(full,0,false,true)
  }
  resume=null
 }
 $('docClass').onclick=()=>{
  if(paced())expandTopic(false)
  else if(detour)display(lessonPlan,detour.pos,detour.show)
  else display(lessonPlan,0,true)
 }
 $('docTopics').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  jump(paced()?+btn.dataset.pos:full.findIndex(p=>p.id===btn.dataset.topic))
 }
 $('docSteps').onclick=e=>{
  const btn=e.target.closest('[data-step]')
  if(btn)openFull(entry().id,+btn.dataset.step,show)
 }
 $('docNext').onclick=()=>jump(pos+1)
 $('docPrev').onclick=()=>jump(pos-1)
 $('docMenu').onclick=$('docShade').onclick=menu
 $('docRead').onclick=$('docPresent').onclick=mode
 $('docFull').onclick=screen
 $('docClose').onclick=()=>exit(false)
 $('docPractice').onclick=()=>exit(true)
 $('docToggleNotes').onclick=()=>{
  notes=!notes
  updateNotes()
  if(notes)$('docNotes').scrollIntoView?.({block:'nearest'})
 }
 document.addEventListener('keydown',e=>{
  if(root.hidden||e.ctrlKey||e.altKey||e.metaKey)return
  if(viewer.key(e)||picker.key(e))return
  const arrow=e.key==='ArrowDown'?'.part-next':e.key==='ArrowUp'?'.part-prev':null
  if(dialog.open){
   if(e.target.tagName==='SELECT'&&arrow)return
   if(arrow)$('syntaxBody').querySelector(arrow).click()
   else if(e.code==='KeyS')$('syntaxOutput').click()
   else if(e.key==='Escape')dialog.close()
   else return
   e.preventDefault()
   return
  }
  if(e.target instanceof HTMLInputElement && !$('docDictionary').open && e.key!=='Escape')return
  const key=e.key
  if($('docDictionary').open){
   if(key==='Escape'){
    e.preventDefault()
    $('docDictionary').close()
   }
   return
  }
  if(key==='Escape'){
   if(root.classList.contains('topicsOpen'))menu()
   else if(show)mode()
   else exit(false)
  }else if(key==='ArrowRight'||key==='PageDown'||(key===' '&&e.target.tagName!=='BUTTON'))jump(pos+1)
  else if(key==='ArrowLeft'||key==='PageUp')jump(pos-1)
  else if(key==='ArrowDown'||key==='ArrowUp'){
   if(entry().visual.type==='syntax')$('docPage').querySelector(arrow).click()
   else if(!visuals.move(key==='ArrowDown'?1:-1))return
  }
  else if(key==='Home')jump(0)
  else if(key==='End')jump(pages.length-1)
  else if(e.code==='KeyF')screen()
  else if(e.code==='KeyS'){
   if(entry().visual.type==='syntax')$('docOutput').click()
   else $('docParse').click()
  }
  else if(e.code==='KeyT')$('docTheory').click()
  else if(e.code==='KeyB')viewer.open(entry().lesson,'bash')
  else if(e.code==='KeyG')$('docTerms').click()
  else if(e.code==='KeyA')toggleAnswer()
  else if(e.code==='KeyN'&&show)$('docToggleNotes').click()
  else return
  e.preventDefault()
  e.stopImmediatePropagation()
 },true)
 return {fromURL,example:(n,key)=>openFull(num(n),key,false,true)}
}
