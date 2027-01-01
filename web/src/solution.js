import {filePlatform,workFiles} from './platform.js'
import {formatCode} from './format-code.js'
import './solution.css'

const reasons=[
 'Имя задания test видно в журнале. Что запустится, решает последний аргумент команды. lint проверяет оформление кода, а test запускает тесты поведения.',
 'push и pull_request стоят на одном уровне. Фильтр branches вложен в push, поэтому ограничивает только отправку кода.',
 'Список needs у build заставляет сборку ждать обе проверки. Если хотя бы одна завершится с ошибкой, сборка не начнётся.',
 'Матрица создаёт по заданию на каждую версию Python. Выражение ${{ matrix.py }} передаёт текущую версию действию setup-python.',
 'Оба шага читают ROOM из env. Сначала build создаёт страницу для серверной 305, затем verify сверяет номер и контрольную сумму.',
 'build сохраняет dist/ под именем site. В needs указан производитель, а download-artifact забирает архив с тем же именем в папку задания preview.',
 'workflow_dispatch добавляет ручной запуск. Условие if пропускает deploy только при таком запуске из main. Поле environment задаёт цель выпуска.',
 'В script перечислены команды. Аргумент test запускает тесты поведения, а lint проверяет только оформление кода.',
 'Первое правило допускает запрос на слияние. Во втором оба условия должны выполняться вместе, поэтому push из другой ветки не создаст запуск.',
 'stages задаёт порядок стадий, а stage относит задание к одной из них. Сборка в package ждёт успешного завершения check.',
 'Матрица создаёт две копии задания. В каждой ${PY} подставляет свою версию в имя образа Python.',
 'Переменная ROOM из variables доступна обеим командам script. Сначала build записывает номер 305, затем verify проверяет страницу.',
 'В build поле artifacts.paths задаёт содержимое архива, а expire_in — срок хранения. В preview параметр artifacts в needs разрешает получить архив.',
 'Правило добавляет deploy для push в main. Значение manual требует подтверждения, а allow_failure со значением false делает этот шаг обязательным.'
]
function explanation(n,name){
 if(n!==15)return reasons[n-1]
 return name==='site.yml'?
  'build ждёт lint и test. Задание deploy получает архив site и выполняет release только при ручном запуске из main. Команда проверяет страницу по HTTP.':
  'Стадия package идёт после проверок. Задание deploy получает архив build через needs и ждёт подтверждения. Команда release проверяет страницу по HTTP.'
}

const lines=text=>text.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n')

// Align matching lines so an insertion does not flag every subsequent line.
// Only the small reference file controls the width of the table.
export function changes(work,solution){
 const a=lines(work),b=lines(solution)
 if(a.length>3000||b.length>3000)return [{from:1,to:1,before:a,after:b}]
 const width=b.length+1,score=new Uint16Array((a.length+1)*width)
 for(let i=a.length-1;i>=0;i--){
  for(let j=b.length-1;j>=0;j--){
   const k=i*width+j
   score[k]=a[i]===b[j]?1+score[k+width+1]:Math.max(score[k+width],score[k+1])
  }
 }
 const blocks=[]
 let i=0,j=0
 while(i<a.length||j<b.length){
  if(a[i]===b[j]){i++;j++;continue}
  const from=i,to=j
  while((i<a.length||j<b.length)&&a[i]!==b[j]){
   const k=i*width+j
   if(j===b.length||(i<a.length&&score[k+width]>=score[k+1]))i++
   else j++
  }
  blocks.push({from:from+1,to:to+1,before:a.slice(from,i),after:b.slice(to,j),context:a[from-1]})
 }
 return blocks
}

// Keep the indentation visible and emphasize a changed value inside a one-line replacement.
function highlighted(text,other,esc){
 if(other===undefined)return formatCode(text,esc)
 let start=0,end=text.length,stop=other.length
 while(start<end&&text[start]===other[start])start++
 while(end>start&&stop>start&&text[end-1]===other[stop-1]){end--;stop--}
 if(start===end)return formatCode(text,esc)
 // Include the whole token, e.g. false → true, even when the last letters agree.
 const word=char=>char&&/[\w-]/.test(char)
 while(word(text[start])&&word(text[start-1]))start--
 while(word(text[end-1])&&word(text[end]))end++
 const comment=text.indexOf('  #',start)
 if(comment>start&&comment<end)end=comment
 return formatCode(text.slice(0,start),esc)+'<mark>'+esc(text.slice(start,end))+'</mark>'+formatCode(text.slice(end),esc)
}

export function solutionView({n,files,work,active,esc,yamlBox}){
 const names=workFiles(files)
 const rows=(list,start,sign,other)=>list.slice(0,80).map((text,index)=>
  `<div class="change-line"><span>${start+index}</span><span>${sign}</span><code>${highlighted(text,other,esc)||' '}</code></div>`
 ).join('')+(list.length>80?`<small>Ещё строк в твоём файле — ${list.length-80}</small>`:'')
 const block=({from,to,before,after,context})=>{
  const pair=before.length===1&&after.length===1
  const jump=before.length?from:Math.max(1,from-1)
  const position=before.length?'К строке '+jump:from===1?'В начало файла':'После строки '+jump
  return `<section class="change">
   <div class="change-head"><span>${before.length?after.length?'Замена':'Только в твоём файле':'Вставка'}</span>
    <button data-jump="${jump}">${position} ↗</button></div>
   ${!before.length&&context!==undefined?rows([context],from-1,''):''}
   ${before.length?`<div class="removed" aria-label="Твой код">${rows(before,from,'−',pair?after[0]:undefined)}</div>`:''}
   ${after.length?`<div class="added" aria-label="Эталон">${rows(after,to,'+',pair?before[0]:undefined)}</div>`:''}
  </section>`
 }
 const tabs=names.map(name=>`<button data-solution="${esc(name)}" aria-pressed="${name===active}">${filePlatform(name)} · ${esc(name)}</button>`).join('')
 const panels=names.map(name=>{
  const diff=changes(work[name],files[name])
  return `<div data-panel="${esc(name)}" ${name===active?'':'hidden'}>
   <p>${esc(explanation(n,name))}</p>
   ${diff.length?`<div class="diff-legend"><span>− Твой код</span><span>+ Эталон</span></div>
    ${diff.map(block).join('')}
    <small>Различия в тексте допустимы. Для зачёта нажми «Проверить» в редакторе.</small>`:
    '<p class="identical">✓ Твой файл совпадает с эталоном. Для зачёта нажми «Проверить».</p>'}
   <details ${diff.length?'':'open'}><summary>Эталон целиком · ${esc(name)}</summary>${yamlBox(files[name])}</details>
  </div>`
 }).join('')
 return `<div class="solution">
  ${names.length>1?`<div class="solution-files">${tabs}</div>`:`<strong>${filePlatform(active)} · ${esc(active)}</strong>`}
  ${panels}
  <div class="solution-actions"><button class="primary" id="editWork">К своему коду</button>
   <button class="secondary" id="demo">${names.length>1?'Запустить оба эталона':'Запустить эталон'}</button>
  </div>
  <small>Эталон запускается в отдельной папке. Твои файлы сохранятся без изменений.</small>
 </div>`
}
