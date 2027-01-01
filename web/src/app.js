import {solutionView} from './solution.js'
import {lessonPlatform,examplePlatform,workFiles} from './platform.js'
import {comparison,comparisonBody} from './comparison.js'
import {formatCode} from './format-code.js'
import './style.css'
import {setupEditorFiles} from './editor-files.js'
import {setupEditorHelp} from './editor-help.js'
import {references,describeTreePath} from './file-tree-guide.js'
import {observeRun} from './variable-source.js'
import {python} from '@codemirror/lang-python'
import {Decoration,ViewPlugin} from '@codemirror/view'
import {setupDocs} from './docs'
import {course,practice} from './course'
import MarkdownIt from 'markdown-it'
import {EditorState} from '@codemirror/state'
import {EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter,drawSelection} from '@codemirror/view'
import {history,defaultKeymap,historyKeymap,indentWithTab} from '@codemirror/commands'
import {highlightSelectionMatches,searchKeymap} from '@codemirror/search'
import {yaml} from '@codemirror/lang-yaml'
import {syntaxHighlighting,HighlightStyle,indentUnit,bracketMatching} from '@codemirror/language'
import {tags} from '@lezer/highlight'
import {PanelLeft,ChevronRight,BookOpen,Moon,Sun,Laptop,Check,Clock3,ListChecks,Lightbulb,ChevronLeft,ArrowRight,FileCode2,RotateCcw,Maximize2,Minimize2,Play,CircleCheck,Ellipsis,SquareTerminal,FolderOpen,Trash2,ChevronDown,ChevronUp,X,Copy,Settings2,BookOpenText,Square,LoaderCircle,CloudCheck,Cloud,Code2,CircleAlert,Info,Monitor,CheckCheck} from 'lucide'

const $=id=>document.getElementById(id)
const html=(id,content)=>$(id).innerHTML=content
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(svg,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg.map(([tag,attr])=>`<${tag} ${Object.entries(attr).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`
const md=new MarkdownIt({html:false,linkify:false})
const num=n=>String(n).padStart(2,'0')
const token=document.querySelector('[name="lab-token"]').content
let n=1, lab, progress=[], tab=0, editor, file, states={}, params={}, timer, saving, busy=false, job, loading=false, consoleMode=0
let completed=null, noticeTimer, lastOutput='', finalMessage=''
async function api(path,body={}){
 const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Lab-Token':token},body:JSON.stringify(body)})
 const value=await response.json()
 if(!response.ok) throw Error(value.error||'Ошибка подключения')
 return value
}
function notice(msg){
 clearTimeout(noticeTimer)
 $('toast').textContent=msg
 $('toast').hidden=false
 noticeTimer=setTimeout(()=>$('toast').hidden=true,5300)
}
const report=error=>notice(error.message==='Failed to fetch'?'Сервер недоступен. Запусти ./lab web и обнови страницу.':error.message)
const click=(id,fn)=>$(id).onclick=async e=>{try{await fn(e)}catch(error){report(error)}}
function modal(title,content){
 $('modalTitle').textContent=title
 html('modalBody',content)
 if(!$('modal').open)$('modal').showModal()
 $('modalBody').scrollTop=0
 enhance($('modalBody'))
}
function close(){$('modal').close()}
function codebox(code){return `<pre><code>${esc(code)}</code></pre>`}
function yamlBox(code){return `<pre class="yaml-box"><code>${formatCode(code,esc)}</code></pre>`}
function enhance(el){
 el.querySelectorAll('pre').forEach(pre=>{
  const copy=document.createElement('button')
  copy.className='copy icon'
  copy.title='Скопировать'
  copy.setAttribute('aria-label','Скопировать')
  copy.innerHTML=icon(Copy,16)
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(pre.querySelector('code').textContent);copy.innerHTML=icon(Check,16);setTimeout(()=>copy.innerHTML=icon(Copy,16),1600)}
   catch{notice('Выдели текст и скопируй его вручную.')}
  }
  pre.append(copy)
 })
 el.querySelectorAll('a[href]').forEach(a=>{
  const href=a.getAttribute('href')
  a.onclick=async e=>{
   e.preventDefault()
   if(href.startsWith('https://')){window.open(href,'_blank','noopener');return}
   const reference=Object.keys(lab.references).find(path=>href===path||href==='../'+path)
   if(reference){close();switchFile(reference);return}
   if(href.includes('work/')){
    const name=Object.keys(lab.files).find(name=>href.endsWith('/'+name))
    if(name){close();switchFile(name);return}
   }
   const lesson=href.match(/^(\d\d)\.md$/)
   if(lesson){close();go(+lesson[1]);return}
   notice('Относительный путь в CICDLab • '+href)
  }
 })
}

const highlight=HighlightStyle.define([
 {tag:[tags.propertyName,tags.attributeName,tags.labelName],color:'#83baff'},
 {tag:[tags.string,tags.special(tags.string)],color:'#a7e6bd'},
 {tag:[tags.keyword,tags.bool,tags.null],color:'#cfabff'},
 {tag:tags.number,color:'#ffca90'},
 {tag:[tags.comment],color:'#8997af',fontStyle:'italic'},
 {tag:[tags.punctuation,tags.separator,tags.operator,tags.meta],color:'#abbad6'}
])
// Highlight expressions inside YAML strings, including quoted rules.
function marks(view){
 const ranges=[]
 for(const {from,to} of view.visibleRanges){
  for(const match of view.state.sliceDoc(from,to).matchAll(/#.*|\$\{\{\s*matrix\.py\s*\}\}|\$\{PY\}|\$CI_(?:PIPELINE_SOURCE|COMMIT_BRANCH)|github\.(?:ref|event_name)|\bROOM\b|==|&&|@v\d+/g)){
   if(match[0].startsWith('#'))continue
   const start=from+match.index
   ranges.push(Decoration.mark({class:'ci-expression'}).range(start,start+match[0].length))
  }
 }
 return Decoration.set(ranges)
}
const expressions=ViewPlugin.fromClass(class{
 constructor(view){this.decorations=marks(view)}
 update(u){if(u.docChanged||u.viewportChanged)this.decorations=marks(u.view)}
},{decorations:p=>p.decorations})
const selectionHelp=setupEditorHelp({icon,esc,
 context:()=>({lesson:num(n),files:lab.files,references:lab.references,params,observations:lab.observations}),
 openSource(name,line){
  if(loading||busy)return
  switchFile(name)
  const doc=editor.state.doc
  const anchor=doc.line(Math.max(1,Math.min(line,doc.lines))).from
  editor.dispatch({selection:{anchor},effects:EditorView.scrollIntoView(anchor,{y:'center'})})
  editor.focus()
 }
})
const editorFiles=setupEditorFiles({icon,esc,select:switchFile})
let lastWork,scrolls={}
function stateFor(name){
 const ref=lab.references[name]
 return EditorState.create({doc:ref?ref.text:lab.files[name],extensions:[
  selectionHelp.extension(name),
  ref?[EditorState.readOnly.of(true),EditorView.editable.of(false),EditorView.contentAttributes.of({tabindex:'0','aria-readonly':'true'})]:[],
  lineNumbers(),highlightActiveLineGutter(),highlightActiveLine(),drawSelection(),history(),highlightSelectionMatches(),bracketMatching(),indentUnit.of('  '),
  name.endsWith(".py")?python():[yaml(),expressions],syntaxHighlighting(highlight),
  keymap.of([{key:'Mod-s',run(){save().catch(report);return true}},{key:'Mod-Enter',run(){start('run');return true}},...defaultKeymap,...historyKeymap,...searchKeymap,indentWithTab]),
  EditorView.lineWrapping,EditorView.darkTheme.of(true),EditorView.contentAttributes.of({'aria-label':'Редактор '+name,'aria-describedby':ref?'refMode refDescription selectionTip':'selectionTip',spellcheck:'false'}),
  EditorView.updateListener.of(u=>{
   if(ref||!u.docChanged)return
   if(lab.comparison){
    delete lab.comparison
    finalMessage=''
    paintOutput()
   }
   delete lab.observations
   lab.files[name]=u.state.doc.toString()
   updateSaved()
   clearTimeout(timer)
   timer=setTimeout(()=>save().catch(report),550)
  })
 ]})
}
function switchFile(name){
 if(!Object.hasOwn(lab.files,name)&&!Object.hasOwn(lab.references,name))return
 selectionHelp.dismiss(editor)
 if(name===file){editorFiles.activate(name);return}
 if(editor&&file){states[file]=editor.state;scrolls[file]=editor.scrollSnapshot()}
 file=name
 const state=states[name]||stateFor(name)
 if(!editor)editor=new EditorView({state,parent:$('editor')})
 else{
  editor.setState(state)
  editor.dispatch({effects:scrolls[name]||EditorView.scrollIntoView(0,{y:'start'})})
 }
 const locked=!!lab.references[name]
 if(!locked)lastWork=name
 editorFiles.activate(name)
 $('reset').disabled=busy||locked
 $('refBar').hidden=!locked
 if(locked){
  $('backToWork').textContent='К работе · '+lastWork
  $('backToWork').onclick=()=>switchFile(lastWork)
  $('refDescription').textContent=describeTreePath(name,num(n))[1]+' «Запустить» использует work.'
 }
 $('type').textContent=name.endsWith('.py')?'Python':'YAML'
}
const dirty=()=>lab&&JSON.stringify(lab.files)!==lab.saved
function updateSaved(){
 const s=dirty()
 html('saved',icon(s?Cloud:CloudCheck,16)+`<span>${s?'Сохранить':'Сохранено'}</span>`)
 $('saved').classList.toggle('dirty',s)
}
async function save(){
 clearTimeout(timer)
 if(saving)await saving
 if(!dirty()||job)return
 const now=JSON.stringify(lab.files)
 saving=api('save',{lesson:num(n),revision:lab.revision,files:lab.files}).then(({revision,passed})=>{
  progress=passed;completed=null;renderNav()
  lab.revision=revision
  lab.saved=now;updateSaved()
 }).finally(()=>{saving=null})
 await saving
 if(dirty())return save()
}
window.addEventListener('beforeunload',event=>{
 if(dirty()){event.preventDefault();event.returnValue=true}
})
function renderNav(){
 $('submit').classList.toggle('allDone',progress.length===15)
 html('count',`${progress.length}<span> / 15</span>`)
 $('fill').style.width=progress.length/15*100+'%'
 html('course',course.map(([label],i)=>{
  const done=progress.includes(num(i+1))
  const heading=[0,7,14].includes(i)?lessonPlatform(i+1):''
  return (heading?`<h3>${heading}</h3>`:'')+`<button class="lesson ${n===i+1?'active':''} ${done?'done':''}" aria-current="${n===i+1?'step':'false'}">
    <i>${done?icon(Check,12):n===i+1?icon(Play,9):''}</i><span>${num(i+1)}</span>${label}</button>`
 }).join(''))
 $('course').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>go(i+1))
 html('env',`<i></i>Локально${icon(ChevronDown,14)}`)
 $('env').title='Среда выполнения'
}
function renderReading(){
 const {goal:summary,steps,result:expected}=practice[n-1]
 const [text,hint]=lab.text.split('## Подсказка')
 const theory=text.split('## Теория')[1].split('## Что подготовлено')[0]
 const task=practice[n-1]
 const linkButtons=`<div class="lesson-links">
    <button id="fromZero" class="secondary">${icon(BookOpen,15)}С нуля</button>
    <button id="docSyntax">Разбор синтаксиса</button>
    <button id="docExample">По строкам</button>
    <button id="docTry">Опыт</button>
    <button id="docMistake">Частая ошибка</button>
   </div>`
 const labels=['Задание','Теория','Подсказка']
 html('tabs',labels.map((l,i)=>`<button class="${tab===i?'on':''}">${icon([ListChecks,BookOpen,Lightbulb][i],17)}${l}</button>`).join(''))
 Array.from($('tabs').children).forEach((btn,i)=>btn.onclick=()=>{tab=i;renderReading()})
 if(tab===0){
  html('reading',`<p class="summary">${md.renderInline(summary)}</p>
    ${linkButtons}
    <h2>Входные данные</h2><p>${esc(task.start)}</p>
    <p>Редактируй только YAML — текст с настройками. Для первого знакомства открой «С нуля». Параметры запуска вводятся через меню «…» по одному на строку.</p>
    <h2>Что нужно сделать</h2>
    <ol class="steps">${steps.map(step=>`<li>${md.renderInline(step)}</li>`).join('')}</ol>
    <h2>Ожидаемый результат</h2>
    ${codebox(expected)}
    <p>${esc(task.files)}</p>
    <h2>Если что-то пошло не так</h2><p>${esc(task.failure)}</p>
    <h2>Самопроверка</h2><p>${esc(task.check)}</p>
    <div class="tip">${icon(Info,18)}<div>Каждый запуск начинается с чистой папки. Файлы над кодом открывают проект. Во вкладке «Файлы» под кодом смотри результаты work, у примера решения отдельный раздел demo. Для зачёта нажми «Проверить». Сохрани имена заданий и остальные настройки заготовки.</div></div>`)
 }else if(tab===1){
  html('reading',linkButtons+'<select id="jumpTheory" aria-label="Перейти к разделу теории"></select>'+md.render(theory))
  const headings=Array.from($('reading').querySelectorAll('h3,h4'))
  $('jumpTheory').innerHTML='<option value="">Разделы теории</option>'+headings.map((el,i)=>`<option value="${i}">${el.tagName==='H4'?'↳ ':''}${esc(el.textContent)}</option>`).join('')
  $('jumpTheory').onchange=e=>{
   const target=headings[e.target.value]
   if(target)$('reading').scrollTop+=target.getBoundingClientRect().top-$('jumpTheory').getBoundingClientRect().bottom-12
   else $('reading').scrollTop=0
  }
  const section=Array.from($('reading').querySelectorAll('h3')).find(h=>h.textContent==='Как повторить пример')
  section.insertAdjacentHTML('afterend','<p><button id="tryExample" class="secondary">Запустить учебный пример · '+examplePlatform(n)+'</button></p>')
  click('tryExample',()=>start('example'))
 }
 else {
  html('reading',`<div class="lesson-links"><button id="hintSyntax">Разбор синтаксиса</button></div><h2>Подсказка к уроку ${num(n)}</h2>${md.render(hint)}`)
  click('hintSyntax',()=>docs.example(n,3))
  if(lab.hasSolution){
   const next=$('reading').querySelector('p:last-child > a:only-child')?.parentElement
   const button=`<p><button class="secondary" id="answer" aria-haspopup="dialog">${icon(Code2)}Показать решение</button></p>`
   if(next)next.insertAdjacentHTML('beforebegin',button)
   else $('reading').insertAdjacentHTML('beforeend',button)
   click('answer',showAnswer)
  }
 }
 if(tab!==2){
  click('fromZero',()=>{tab=1;renderReading()})
  click('docSyntax',()=>docs.example(n,3))
  click('docExample',()=>docs.example(n,4))
  click('docMistake',()=>docs.example(n,5))
  click('docTry',()=>docs.example(n,7))
 }
 enhance($('reading'));$('reading').scrollTop=0
}
async function showAnswer(event){
 if(loading||busy||!lab?.hasSolution)return
 const button=event.currentTarget,current=lab
 button.disabled=true
 try{
  const files=await api('solution',{lesson:num(n)})
  if(lab!==current||busy||loading||!$('docs').hidden||$('modal').open)return
  let active=lastWork
  modal('Решение · Урок '+num(n),solutionView({n,files,work:lab.files,active,esc,yamlBox}))
  const body=$('modalBody')
  for(const tab of body.querySelectorAll('[data-solution]'))tab.onclick=()=>{
   active=tab.dataset.solution
   for(const option of body.querySelectorAll('[data-solution]'))option.setAttribute('aria-pressed',String(tab===option))
   for(const panel of body.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==active
  }
  function edit(line){
   close()
   switchFile(active)
   if(line){
    const anchor=editor.state.doc.line(Math.min(line,editor.state.doc.lines)).from
    editor.dispatch({selection:{anchor},effects:EditorView.scrollIntoView(anchor,{y:'center'})})
   }
   editor.focus()
  }
  for(const jump of body.querySelectorAll('[data-jump]'))jump.onclick=()=>edit(+jump.dataset.jump)
  click('editWork',()=>edit())
  click('demo',()=>{close();start('demo')})
 }finally{button.disabled=false}
}
function present(){
 const [title,mins]=course[n-1]
 document.title=title+' · CICDLab'
 $('title').textContent=title
 $('solution').hidden=!lab.hasSolution
 $('num').textContent='Урок '+num(n)
 $('platform').textContent=lessonPlatform(n)
 html('duration',icon(Clock3,14)+mins+' мин')
 $('crumbNum').textContent='Урок '+num(n)
 $('pager').textContent=`${n} из 15`
 $('previous').disabled=n===1
 html('next',(n===15?'К итогам':'Следующий урок')+icon(ArrowRight,16))
 renderNav();renderReading();file=null;states={};scrolls={}
 const names=workFiles(lab.files)
 editorFiles.setFiles(num(n),names,lab.references)
 switchFile(names[0])
 updateSaved()
 lastOutput='';finalMessage='';params={};refreshMenu();displayConsole(0);paintOutput()
}
async function go(index,initial=false){
 if(loading||busy){notice('Сначала дождись завершения запуска.');return}
 document.body.classList.remove('drawer','full')
 if(index===n&&lab)return
 loading=true
 $('editor').inert=true
 try{
  await save()
  const data=await api('lesson',{lesson:num(index)})
  n=index;lab=data;lab.references=references(num(n),data.original||{});lab.saved=JSON.stringify(data.files);tab=0
  localStorage.lastLesson=n
  if(!initial&&location.hash!=='#'+num(n))historyPush(n)
  present()
  if(!initial&&innerWidth<=820)window.scrollTo(0,0)
  const active=$('course').querySelector('.active')
  if(active.offsetTop+active.offsetHeight>$('course').scrollTop+$('course').clientHeight||active.offsetTop<$('course').scrollTop)$('course').scrollTop=active.offsetTop-70
 }catch(err){report(err)}finally{loading=false;$('editor').inert=false}
}
function historyPush(index){window.history.pushState(null,'','#'+num(index))}
const docs=setupDocs({icon,esc,current:()=>n,openLesson:go,progress:()=>progress,results:()=>showSubmission().catch(report)})
window.onpopstate=()=>{
 if(!docs.fromURL())go(validIndex(location.hash.slice(1))||1,true)
}
function validIndex(v){return +v>=1&&+v<=15&&Number.isInteger(+v)?+v:null}


function refreshMenu(){
 html('extras',[
  [ScrollIcon(),'План запуска','plan'],
  [icon(Settings2,16),'Параметры запуска'+(Object.keys(params).length?' • '+Object.keys(params).length:''),'params']
 ].map(([svg,text,id])=>`<button id="opt-${id}">${svg}${text}</button>`).join(''))
 click('opt-plan',()=>start('plan'))
 click('opt-params',()=>{
  modal('Параметры запуска','<p>По одному параметру на строку в формате имя=значение. Очисти поле для исходного сценария. Параметры влияют только на запуск и план до смены урока.</p><p><code>event</code> — push (отправка), request (запрос на слияние) или manual (новый запуск из интерфейса)<br><code>branch</code> — имя ветки, для запроса GitHub укажи цель, например main<br><code>approve</code> — 0 (ожидание) или 1 (подтвердить задание GitLab)<br><code>fault=1</code> — сбой при выпуске</p><textarea id="vars" spellcheck="false" rows="6" placeholder="event=push&#10;branch=main"></textarea><button class="primary" id="setVars">Применить</button>')
  $('vars').value=Object.entries(params).map(([k,v])=>k+'='+v).join('\n')
  click('setVars',()=>{
   const entries=$('vars').value.split('\n').filter(l=>l.trim()).map(line=>line.trim().match(/^([a-zA-Z_]\w*)=(.*)$/))
   if(entries.length>16||entries.some(e=>!e||e[2].length>1000)){ $('vars').setCustomValidity('До 16 строк в формате имя=значение');$('vars').reportValidity();return }
   if(new Set(entries.map(e=>e[1])).size!==entries.length){
    $('vars').setCustomValidity('Задай каждый параметр только один раз.');$('vars').reportValidity();return
   }
   selectionHelp.dismiss(editor)
   delete lab.observations
   params=Object.fromEntries(entries.map(e=>e.slice(1)))
   close();refreshMenu()
   notice(entries.length?'Параметры применены':'Параметры очищены')
  })
 })
 $('extra').classList.toggle('configured',!!Object.keys(params).length)
}
function ScrollIcon(){return icon(ListChecks,16)}
function displayConsole(mode){
 consoleMode=mode
 $('ide').classList.remove('collapsed')
 html('collapse',icon(ChevronDown,17))
 $('terminalTab').classList.toggle('on',!mode)
 $('artifactsTab').classList.toggle('on',!!mode)
 $('artifacts').hidden=!mode
 $('output').hidden=$('result').hidden=!!mode
 if(mode){
  html('artifacts',Object.entries(lab.outputs).map(([f,v])=>`<h4>${esc(f)}</h4>${codebox(v)}`).join('')||
    'Здесь появятся файлы после запуска сборки. Тесты выводят результат в терминал. Проверка работает во временной папке.')
  enhance($('artifacts'))
 }
}
function paintOutput(){
 const colors=line=>/^(ok:|✓|.*SUCCESS)|Лаборатория запущена/.test(line)?'green':/failed|fatal:|ERROR|^✗/.test(line)&&!line.includes('failed=0')?'red':line.startsWith('changed:')?'yellow':/^(▶|    \$)/.test(line)?'sky':''
 html('output',lastOutput?lastOutput.split('\n').map(l=>`<span class="${colors(l)}">${esc(l)}</span>`).join('\n'):
 `<div class="prompt"><span>❯</span> ${busy?'Выполняется…':'Готов к запуску · '+lessonPlatform(n)} <b></b></div>`)
 html('result',finalMessage)
 if($('continue'))click('continue',nextLesson)
 if($('compare'))click('compare',showComparison)
 if(!consoleMode)$('console').scrollTop=$('console').scrollHeight
}
function showComparison(){
 const result=lab.comparison
 modal('Урок '+num(n)+' зачтён · Сравнение запусков',comparisonBody(n,result,{esc,codebox}))
 const button=$('compareYaml'),container=$('pairedYaml')
 click('compareYaml',async()=>{
  if(!container.childElementCount){
   button.disabled=true
   try{
    const files=n===15?lab.files:await api('solution',{lesson:num(n+7)})
    container.innerHTML=yamlBox(files['.gitlab-ci.yml'])
    enhance(container)
   }finally{button.disabled=false}
  }
  container.hidden=!container.hidden
  button.textContent=(container.hidden?'Показать':'Скрыть')+' .gitlab-ci.yml'
  button.setAttribute('aria-expanded',String(!container.hidden))
  if(!container.hidden)button.scrollIntoView?.({block:'start'})
 })
 const complete=progress.length===15
 if(complete)$('compareNext').textContent='К итогам →'
 click('compareNext',()=>{close();return complete?showSubmission():nextLesson()})
}
function buttons(){
 html('run',busy?icon(Square,15)+'Остановить':icon(Play,16)+'Запустить')
 html('check',icon(CircleCheck,17)+'Проверить')
 $('run').classList.toggle('stop',busy)
 $('solution').disabled=$('submit').disabled=$('check').disabled=$('extra').disabled=busy
 $('reset').disabled=busy||!!lab?.references[file]
 $('run').disabled=busy&&!job
 $('editor').inert=busy
}
const labels={run:'Запуск',demo:'Эталон',example:'Учебный пример',check:'Проверка',plan:'План запуска'}
async function sync(){
 const state=await api('state')
 progress=state.passed;completed=state.completed
 renderNav()
 return state.running
}
async function start(action,existing=null){
 if(busy||loading||!lab)return
 selectionHelp.dismiss(editor)
 if(action==='run')delete lab.observations
 delete lab.comparison
 busy=true;buttons()
 displayConsole(0)
 lastOutput='';finalMessage='';paintOutput()
 try{
  await save()
  job=existing||await api('start',{action,lesson:num(n),revision:lab.revision,params:['run','plan'].includes(action)?params:{}})
  buttons()
  const cmd='./lab '+action+' '+n+(['run','plan'].includes(action)?Object.entries(params).map(([k,v])=>` -e ${k}=${v}`).join(''):'')
  do{
   // Keep the GitHub check visible. The second log stays available in the comparison.
   const output=action==='check'&&n<=7&&!job.output.includes('✗')?
    job.output.split('\nДля сравнения · GitLab CI/CD')[0].trimEnd():job.output
   lastOutput=`❯ ${cmd}\n${output}`
   paintOutput()
   if(job.code!==null)break
   await new Promise(resolve=>setTimeout(resolve,240))
   job=await api('job',{id:job.id})
  }while(true)
  const success=job.code===0
  if(action==='run'&&success&&!existing)lab.observations=observeRun(job.output)
  const passed=success&&action==='check'
  if(passed)lab.comparison=comparison(n,job.output)
  const compare=lab.comparison?'<button id="compare">Сравнить с GitLab</button>':''
  if(lab.comparison&&n<=7){
   const summary=lab.comparison.platforms.map((run,i)=>{
    const label=i===0?'GitHub Actions':'GitLab CI/CD'
    return '✓ '+label+' · '+(run.results.length?run.results:run.jobs).join(' · ')
   })
   lastOutput+='\n'+summary.join('\n')
  }
  finalMessage=`<div class="finish ${success?'green':'red'}">${icon(success?CircleCheck:CircleAlert,16)}${success?(action==='check'?'Урок пройден':labels[action]+' • готово'):(job.code<0?'Остановлено':'Проверь вывод выше')}${compare}${passed?'<button id="continue">Дальше →</button>':''}</div>`
  await sync()
  lab.outputs=await api('outputs',{lesson:num(n)})
  if(consoleMode)displayConsole(consoleMode)
  if(passed&&progress.length===15)handinDialog()
 }catch(err){
  lastOutput+='\n✗ '+err.message
  report(err)
 }finally{
  job=null;busy=false;buttons();paintOutput()
  if(dirty())save().catch(report)
 }
}
function nextLesson(){
 if(n<15)return go(n+1)
 return showSubmission()
}
async function showSubmission(){
 if(busy||loading||!lab)return
 document.body.classList.remove('drawer')
 await save()
 if(await sync()){notice('Сначала дождись завершения запуска.');return}
 handinDialog()
}
function handinDialog(){
 const missing=course.map(([label],i)=>({label,id:num(i+1)})).filter(item=>!progress.includes(item.id))
 const done=missing.length===0
 const date=done?new Date(completed*1000).toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'}):''
 const rows=course.map(([label],i)=>{
  const id=num(i+1),ok=progress.includes(id)
  return `<div class="scoreRow ${ok?'ok':''}">${icon(ok?CircleCheck:Clock3,15)}<span>${id}</span>${esc(label)}</div>`
 })
 modal('CICDLab · Итоги курса',`<div class="score ${done?'complete':''}">
  <div class="scoreTop"><div><strong>${done?'Курс пройден':'Курс в процессе'}</strong>
  <div>${done?'Все задания зачтены · '+date:'Для зачёта выполни все 15 заданий'}</div></div>
  <b>${progress.length}<small> / 15</small></b></div>
  ${done?`<div class="student">
   <label>Имя и фамилия<input id="studentName" autocomplete="off" maxlength="45" placeholder="Введи имя и фамилию"></label>
   <label>Группа<input id="studentGroup" autocomplete="off" maxlength="18" placeholder="Номер группы"></label>
  </div>`:''}
  <div class="scoreGrid"><div><b>GitHub Actions</b>${rows.slice(0,7).join('')}</div>
  <div><b>GitLab и итоговый проект</b>${rows.slice(7).join('')}</div></div>
  ${done?`<div class="scoreFoot">Впиши имя и группу и сделай скриншот этого окна для сдачи.</div>`:
  `<button class="primary" id="missing">К уроку ${missing[0].id} ${icon(ArrowRight,16)}</button>`}
 </div>`)
 if(done){
  for(const key of ['studentName','studentGroup']){
   const input=$(key)
   input.value=sessionStorage.getItem(key)||''
   input.oninput=()=>sessionStorage.setItem(key,input.value)
  }
 }else click('missing',()=>{close();go(+missing[0].id)})
}
function showEnv(){
 modal('Среда выполнения',`<h3>${icon(Monitor)} Локальная модель CI/CD</h3>
 <p>Тренажёр читает учебное подмножество YAML. События, матрица версий, образы и подтверждения моделируются. Задания выполняются по очереди одним установленным Python.</p>
 <p>Команды проекта из examples/intro/ci.py действительно выполняют тесты, собирают сайт и проверяют его по HTTP. У каждой job своя папка. Внешней публикации нет.</p>
 <p>Для запуска на платформах открой инструкцию examples/intro/README.md в репозитории курса.</p>`)
}
function theme(dark){
 document.body.classList.toggle('dark',dark);html('theme',icon(dark?Sun:Moon,19))
 localStorage.dark=dark?'1':'0'
}
theme(localStorage.dark==='1')
const icons={menu:PanelLeft,right:ChevronRight,previous:ChevronLeft,reset:RotateCcw,expand:Maximize2,extra:Ellipsis,clear:Trash2,collapse:ChevronDown,close:X}
for(const [id,svg] of Object.entries(icons))html(id,icon(svg,id==='right'?15:18))
html('terminalTab',icon(SquareTerminal,16)+'Терминал')
html('artifactsTab',icon(FolderOpen,16)+'Файлы')
$('guide').setAttribute('aria-label','Справочник')
html('guide',icon(BookOpen,17)+'<span>Справочник</span>')
buttons()
click('theme',()=>theme(!document.body.classList.contains('dark')))
click('menu',()=>document.body.classList.toggle(innerWidth<=1100?'drawer':'folded'))
click('shade',()=>document.body.classList.remove('drawer'))
click('guide',async()=>modal('Справочник CI/CD',md.render((await api('guide')).text.split('\n').slice(4).join('\n'))))
html('submit',icon(CheckCheck,18)+'Итоги курса')
click('submit',showSubmission)
click('env',showEnv)
click('close',close)
click('previous',()=>go(n-1))
click('next',nextLesson)
click('run',()=>busy&&job?api('stop',{id:job.id}):start('run'))
click('check',()=>start('check'))
html('solution',icon(Code2,16)+'Решение')
click('solution',showAnswer)
click('saved',async()=>{await save();notice('Файлы сохранены в work/'+num(n))})
click('extra',()=>{$('extras').hidden=!$('extras').hidden})
click('terminalTab',()=>displayConsole(0))
click('artifactsTab',()=>displayConsole(1))
click('clear',()=>{lastOutput=finalMessage='';displayConsole(0);paintOutput()})
click('expand',()=>{const full=document.body.classList.toggle('full');html('expand',icon(full?Minimize2:Maximize2,18))})
click('collapse',()=>{const collapsed=$('ide').classList.toggle('collapsed');html('collapse',icon(collapsed?ChevronUp:ChevronDown,17))})
click('reset',()=>{
 if(!Object.hasOwn(lab.files,file)||busy)return
 modal('Вернуть заготовку?',`<p>Изменения в файле <code>${esc(file)}</code> будут заменены исходным кодом урока. Остальные файлы останутся прежними.</p><button class="primary" id="restore">Восстановить файл</button>`)
 click('restore',async()=>{
  close()
  editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:lab.original[file]}})
  await save();notice('Файл восстановлен. Отменить можно через ⌘Z.')
 })
})
document.addEventListener('click',event=>{if(!event.target.closest('#extra'))$('extras').hidden=true})
document.addEventListener('keydown',e=>{
 if(!$('docs').hidden)return
 if(e.key==='Escape'){
  if(selectionHelp.dismiss(editor)||editorFiles.dismiss())return
  $('extras').hidden=true
  if(!$('modal').open){
   document.body.classList.remove('drawer')
   if(document.body.classList.contains('full'))$('expand').click()
  }
 }
 if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save().catch(report)}
})
for(const id of ['handle','grip']){
 const h=$(id)
 h.onpointerdown=e=>{
  h.setPointerCapture(e.pointerId)
  const bounds=$(id==='handle'?'handle':'console').getBoundingClientRect()
  const rect=h.parentNode.getBoundingClientRect()
  h.onpointermove=me=>{
   if(id==='handle')document.documentElement.style.setProperty('--reading',Math.max(33,Math.min(62,100*(me.clientX-rect.x)/rect.width))+'%')
   else $('ide').style.setProperty('--console',Math.min(60,Math.max(12,(bounds.bottom-me.clientY-45)/rect.height*100))+'%')
  }
  h.onlostpointercapture=()=>h.onpointermove=null
 }
}
async function init(){
 const running=await sync()
 await go(validIndex(running?.lesson)||validIndex(location.hash.slice(1))||validIndex(localStorage.lastLesson)||1,true)
 if(running)start(running.action,running)
 docs.fromURL()
}
init().catch(report)
