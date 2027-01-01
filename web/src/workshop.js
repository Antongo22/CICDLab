import {practiceMap,pointLabel} from './practice-map.js'
import {preparation,excerpts,scenarioKeys} from './preparation.js'
import {examplePlatform,workFiles} from './platform.js'
import './workshop.css'

export function workshop({n,lab,task,links,esc,codebox,yamlBox}){
 const g=preparation[n-1],path='examples/mini/'+String(n).padStart(2,'0')+'.yml'
 const source=lab.references[path].text
 const map=practiceMap[n-1]
 const table=rows=>`<dl class="guide-list">${rows.map(([key,text])=>
  `<div><dt><code>${esc(key)}</code></dt><dd>${esc(text)}</dd></div>`).join('')}</dl>`
 const fragments=excerpts(g,source).map(({start,end,text})=>
  `<small>${esc(path)} · ${start===end?'строка '+start:'строки '+start+'–'+end}</small>${yamlBox(text)}`).join('')
 const files=workFiles(lab.files).map(name=>`<button data-work="${esc(name)}">${esc(name)}</button>`).join('')
 const cases=g.cases?`<h3>Сценарии для проверки</h3>
  <p>Нажми на условия, чтобы запустить свой YAML один раз. Каждая кнопка задаёт свои параметры. Настройки в меню «…» останутся прежними. Рядом с кнопкой указан ожидаемый результат.</p>
  <details><summary>Как читать параметры запуска</summary>${table(scenarioKeys(g))}</details>
  ${g.cases.some(([params])=>params.includes('fault=1'))?'<p>Для fault=1 ожидается ошибка. Ищи «Откат выполнен» в журнале и номер 101 в deploy/staging/index.html. Затем повтори успешный выпуск.</p>':''}
  <div class="guide-cases">${g.cases.map(([params,result])=>`<div><button data-scenario="${esc(params)}">${esc(params||'Без параметров')}</button><span>${esc(result)}</span></div>`).join('')}</div>`:''
 return `<div id="guideNav" role="navigation" aria-label="Разделы задания">
   ${['Основа','Пример','Практика','Проверка'].map((label,i)=>`<button data-section="${i}">${label}</button>`).join('')}
  </div>
  <section class="guide-section">
   <p class="summary">${esc(task.goal)} <button id="findFields">Где править →</button></p>
   <p>${esc(g.why)}</p>
   <h2>${n===1?'Что умеет ci.py':'Инструменты урока'}</h2>
   ${g.details?`<table class="guide-commands" aria-label="Команды ci.py"><tbody>${g.tools.map(([command,effect])=>
    `<tr><th scope="row"><code>${esc(command)}</code></th><td>${esc(effect)}</td></tr>`).join('')}</tbody></table>
    <details><summary>Что делает каждая команда</summary>${table(g.details)}</details>`:table(g.tools)}
   ${g.note?`<p>${esc(g.note)}</p>`:''}
   <h2>Как читать запись</h2>${g.grammar?`<p>${esc(g.grammar)}</p>`:''}
   ${table(g.parts)}
   ${g.pattern?`<h3>Как совместить события</h3>${yamlBox(g.pattern)}<p>${esc(g.patternNote)}</p>`:''}
   ${links}
  </section>
  <section class="guide-section">
   <h2>Рабочий пример · ${examplePlatform(n)}</h2>
   <p>${esc(g.example)}</p>${fragments}
   <div class="guide-quiz" role="group" aria-label="Прогноз">
    <strong>${esc(g.question)}</strong>
    ${g.options.map((option,i)=>`<button data-guess="${i}" aria-pressed="false">${esc(option)}</button>`).join('')}
    <div id="guessResult" role="status"></div>
   </div>
   <div class="guide-buttons"><button id="runSample" class="secondary">Запустить пример</button><button id="openSample">Весь файл</button></div>
   <p>Пример выполняется отдельно, без зачёта. В терминале найди фрагмент <code>${esc(g.evidence)}</code>.</p>
  </section>
  <section class="guide-section">
   <h2>Самостоятельное задание</h2>
   <div class="guide-buttons">Рабочий файл ${files}</div>
   <details><summary>Что уже настроено</summary><p>${esc(task.start)}</p></details>
   <div class="guide-transfer"><strong>Первый запуск заготовки</strong><br>Нажми «Запустить» без параметров и найди эту запись в терминале.
    <code>${esc(map.before)}</code>${esc(map.why)}</div>
   <h3 id="practiceFields">Где править</h3>
   <p class="summary">${esc(task.goal)}</p>
   <p>Нажми на поле для перехода в редактор. Стрелка показывает вложенность.</p>
   <dl class="guide-list guide-points">${map.points.map(([path,tip])=>
    `<div><dt><button data-point="${esc(path)}">${esc(pointLabel(path))}</button></dt><dd>${esc(tip)}</dd></div>`).join('')}</dl>
   <h3>Что нужно сделать</h3>
   <ol class="steps">${task.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>
   <p>Меняй только YAML. Сохрани имена заданий, версии действий и остальные настройки заготовки. Кнопка «Запустить» использует рабочие файлы.</p>
  </section>
  <section class="guide-section">
   <h2>Ожидаемый результат</h2><p>Сверяй события и ключевые строки. Стрелки вправо показывают порядок действий.</p>${codebox(task.result)}
   <p>${esc(task.files)}</p>
   <p>После запуска смотри «Терминал» и «Файлы» под редактором. «… → План запуска» показывает зависимости без выполнения команд.</p>
   ${cases}
   <h3>Если что-то пошло не так</h3><p>${esc(task.failure)}</p>
   <h3>Самопроверка</h3><p>${esc(task.check)}</p>
   <p>Для зачёта нажми «Проверить». У проверки свои входные данные. Если застрял, начни с подсказки. В «Решении» можно сравнить свой файл с эталоном.</p>
   <button id="guideHint" class="secondary">Перейти к подсказке</button>
  </section>`
}

export function bindWorkshop({root,n,lab,switchFile,goToField,run,showHint}){
 const g=preparation[n-1],nav=root.querySelector('#guideNav')
 const sections=Array.from(root.querySelectorAll('.guide-section'))
 const top=el=>el.getBoundingClientRect().top
 const update=()=>{
  const index=root.scrollTop+root.clientHeight>=root.scrollHeight-1?sections.length-1:sections.reduce((selected,section,i)=>top(section)<=nav.getBoundingClientRect().bottom+4?i:selected,0)
  for(const button of nav.children)button.setAttribute('aria-current',+button.dataset.section===index?'location':'false')
 }
 for(const button of nav.children)button.onclick=()=>{
  root.scrollTop+=top(sections[+button.dataset.section])-nav.getBoundingClientRect().bottom
 }
 root.querySelector('#findFields').onclick=()=>{
  root.scrollTop+=top(root.querySelector('#practiceFields'))-nav.getBoundingClientRect().bottom-12
 }
 for(const button of root.querySelectorAll('[data-point]'))button.onclick=()=>goToField(button.dataset.point)
 root.onscroll=update
 update()
 const guess=index=>{
  const correct=index===g.correct
  lab.guess=index
  for(const button of root.querySelectorAll('[data-guess]'))button.setAttribute('aria-pressed',String(+button.dataset.guess===index))
  root.querySelector('#guessResult').textContent=(correct?'Верно. ':'Проверь ещё раз. ')+g.reason
 }
 for(const button of root.querySelectorAll('[data-guess]'))button.onclick=()=>guess(+button.dataset.guess)
 if(lab.guess!==undefined)guess(lab.guess)
 root.querySelector('#runSample').onclick=()=>run('example')
 root.querySelector('#openSample').onclick=()=>switchFile('examples/mini/'+String(n).padStart(2,'0')+'.yml')
 for(const button of root.querySelectorAll('[data-work]'))button.onclick=()=>switchFile(button.dataset.work)
 for(const button of root.querySelectorAll('[data-scenario]'))button.onclick=()=>{
  const pairs=button.dataset.scenario.split(' ').filter(Boolean).map(pair=>pair.split('='))
  run('run',null,Object.fromEntries(pairs))
 }
 root.querySelector('#guideHint').onclick=showHint
}
