import {examplePlatform,lessonPlatform} from './platform.js'
import MarkdownIt from 'markdown-it'
import {Copy, X} from 'lucide'
import {copyText} from './linked-code.js'
import samples from './samples.json' with {type:'json'}

// Independent shell illustrations. They never run in the browser or replace the YAML.
export const bash=[
 ['python3 ci.py lint','Запускаем проверку оформления. В шаге run используется та же команда с интерпретатором python.'],
 ['branch=release\nif [ "$branch" = release ]; then\n  python3 ci.py lint\nfi','Условие проверяет одну строку. Фильтр branches делает выбор ещё до запуска команды.'],
 ['python3 ci.py test && python3 ci.py build','Правая команда выполнится после успеха левой. В GitHub needs связывает отдельные задания, у каждого своя папка.'],
 ['for py in 3.13 3.14; do\n  echo "Python $py"\ndone','Цикл печатает два значения по очереди. Матрица создаёт две копии задания, каждая выбирает свою версию.'],
 ['export ROOM=412\npython3 ci.py build\npython3 ci.py verify','export передаёт переменную обеим командам. В GitHub то же значение задаётся в env.'],
 ['python3 ci.py build && cp -R dist report','cp с параметром -R копирует каталог с файлами. Между разными машинами вместо локальной копии нужен архив артефактов.'],
 ['event=manual\nbranch=release\nif [ "$event" = manual ] && [ "$branch" = release ]; then\n  echo "Выпуск разрешён"\nfi','И событие, и ветка должны совпасть. В GitHub имя события workflow_dispatch, а ветка указана полной ссылкой.'],
 ['python3 ci.py lint','В терминале Python уже должен быть установлен. В GitLab образ image предоставляет его до script.'],
 ['source_name=push\nbranch=release\nif [ "$source_name" = push ] && [ "$branch" = release ]; then\n  echo "Создать запуск"\nfi','Две проверки соединены знаками &&. В GitLab источник и ветку передаёт платформа.'],
 ['python3 ci.py lint && python3 ci.py build','Здесь две команды. В GitLab в стадии check может быть несколько заданий. Обычно должны пройти все.'],
 ['for PY in 3.13 3.14; do\n  echo "python:${PY}-slim"\ndone','Скобки отделяют переменную от постоянного окончания. Цикл покажет два имени, но не скачает образы.'],
 ['ROOM=412 python3 ci.py build\nROOM=412 python3 ci.py verify','Назначение перед командой действует один раз. В GitLab общее значение variables доступно обеим командам.'],
 ['python3 ci.py build && test -f dist/index.html && echo "Файл есть"','test с флагом -f проверяет наличие обычного файла. В отдельной job файл появится только после передачи результата.'],
 ['read -r answer\nif [ "$answer" = yes ]; then\n  echo "Подтверждено"\nfi','read ждёт строку ответа, -r сохраняет обратные косые черты. В GitLab кнопка manual позволяет дождаться решения без занятого исполнителя.'],
 ['ROOM=412 python3 ci.py build\nROOM=412 python3 ci.py release\nROOM=507 python3 ci.py build\nROOM=507 FAULT=1 python3 ci.py release\necho "Код $?"\ncat staging/index.html','После ошибки $? содержит код 1. cat покажет прежнюю страницу 412. Выполняй команды по одной.']
]
export function setupLessonView({root,icon,esc,formatCode}){
 const dialog=document.createElement('dialog')
 dialog.id='lessonView'
 dialog.setAttribute('aria-labelledby','viewHeading')
 root.append(dialog)
 const md=new MarkdownIt({html:false})
 let n
 const $=s=>dialog.querySelector(s)
 function panel(title,text,highlight=false){
  return `<div class="d-code"><div class="d-caption"><span>${esc(title)}</span><button aria-label="Скопировать" class="d-compact">${icon(Copy,16)}</button></div><pre tabindex="0">${highlight?formatCode(text):esc(text)}</pre></div>`
 }
 function theory(){
  const id=String(n).padStart(2,'0')
  const raw=require('../../lessons/'+id+'.md')
  const chapters=raw.split('## Теория')[1].split('## Что подготовлено')[0].trim().split(/^### /m).filter(Boolean)
  const labels=chapters.map(s=>s.split('\n')[0])
  $('.view-body').innerHTML=`<select aria-label="Раздел теории">${labels.map((v,i)=>`<option value="${i}">${esc(v)}</option>`).join('')}</select><div class="reading"></div>`
  const picker=$('select')
  picker.onchange=()=>{
   const section=+picker.value
   $('.reading').innerHTML=md.render('### '+chapters[section])
   $('.reading').scrollTop=0
  }
  picker.onchange()
 }
 function paint(mode){
  const platform=mode==='bash'?'Bash':mode==='theory'?lessonPlatform(n):examplePlatform(n)
  $('#viewHeading').textContent='Урок '+String(n).padStart(2,'0')+' · '+platform
  dialog.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.view))
  if(mode==='theory')return theory()
  const data=samples.lessons[n-1]
  const body=$('.view-body')
  if(mode==='bash'){
   const [script,description]=bash[n-1]
   body.innerHTML=`<p>Для Bash открой отдельную папку с копией ci.py. Команды могут менять файлы в этой папке.</p>${panel('Bash · пример для сравнения',script)}<p>${esc(description)}</p>
    <details><summary>Как читать знаки Bash</summary><p>Знак = без пробелов задаёт значение, $ читает его. Кавычки сохраняют строку целиком. echo печатает текст. Внутри [ ] знак = с пробелами сравнивает строки. if проверяет условие, then открывает действия, fi завершает выбор. Точка с запятой разделяет команды одной строки. Символы && требуют успеха предыдущей команды. Цикл for берёт значения после in и повторяет команды между do и done.</p></details>`
   copyText(body.querySelector('button'),script,icon)
   return
  }
  const id=String(n).padStart(2,'0')
  const entries=mode==='files'?[['examples/mini/'+id+'.yml',data.yaml],['examples/intro/ci.py',samples.program]]:
   [['Терминал',data.log],...Object.entries(data.files)]
  const command='./lab example '+n
  body.innerHTML=`${mode==='output'?panel('Команда из корня CICDLab',command):''}
   <select aria-label="Файл или журнал">${entries.map(([key],i)=>`<option value="${i}">${esc(key)}</option>`).join('')}</select>
   <div class="view-output"></div>
   <small>${mode==='files'?'Это файлы учебного примера. Рабочие файлы открываются в редакторе.':'Запись учебного запуска. Пути начинаются с имени задания. '+(data.log.includes('<t>')?'Время тестов заменено на &lt;t&gt;.':'')}</small>`
  if(mode==='output')copyText(body.querySelector('button'),command,icon)
  const picker=$('select')
  picker.onchange=()=>{
   const [name,text]=entries[+picker.value]
   $('.view-output').innerHTML=panel(name,text,name.endsWith('.yml'))
   copyText($('.view-output button'),text,icon)
  }
  picker.onchange()
 }
 function open(lesson,mode){
  n=lesson
  dialog.innerHTML=`<div class="modalHead"><h2 id="viewHeading"></h2>
   <div class="v-choices">${[['files','Файлы'],['bash','Bash'],['output','Запуск и вывод'],['theory','Теория']].map(([key,title])=>`<button data-view="${key}">${title}</button>`).join('')}</div>
   <button id="closeView" class="d-compact" aria-label="Закрыть">${icon(X,18)}</button></div>
   <div class="view-body"></div>`
  $('#closeView').onclick=()=>dialog.close()
  dialog.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>paint(b.dataset.view))
  paint(mode)
  dialog.showModal()
  $('#closeView').focus()
 }
 return {open,close:()=>{if(dialog.open)dialog.close()},key:e=>{
  if(!dialog.open)return false
  if(e.key==='Escape'||e.code==='KeyS'){e.preventDefault();dialog.close()}
  if(e.target.tagName!=='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key)&&$('select')){
   const select=$('select')
   select.selectedIndex=Math.min(select.length-1,Math.max(0,select.selectedIndex+(e.key==='ArrowDown'?1:-1)))
   select.onchange()
   e.preventDefault()
  }
  return true
 }}
}
