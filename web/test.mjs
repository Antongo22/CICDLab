// Offline component test. Uses local files with an in-memory data source only.
import {practiceMap,locatePoint,pointLabel} from './src/practice-map.js'
import {JSDOM} from 'jsdom'
import {preparation,excerpts,scenarioKeys} from './src/preparation.js'
import samples from './src/samples.json' with {type:'json'}
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window, d=w.document, $=id=>d.getElementById(id)
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.scrollTo=()=>{}
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.HTMLDialogElement.prototype.close ??= function(){this.open=false}
let passed=[], runs=0
const solutions=[]
function files(root,id){
 const dir='../'+root+'/'+id+'/'
 return Object.fromEntries(readdirSync(dir,{recursive:true}).sort().filter(f=>/\.(j2|yml)$/.test(f)).map(f=>[f,read(dir+f)]))
}
w.fetch=async (path,options)=>{
 const req=JSON.parse(options.body),id=req.lesson
 let result
 switch(path){
 case '/api/state':result={hosts:{},passed,completed:passed.length===15?1780000000:null};break
 case '/api/lesson':result={text:read('../lessons/'+id+'.md'),files:files('starters',id),original:files('starters',id),hasSolution:true,revision:'a',outputs:{}};break
 case '/api/solution':solutions.push(id);result=files('solutions',id);break
 case '/api/guide':result={text:read('../GUIDE.md')};break
 case '/api/start':
  runs++
  result={id:'job',action:req.action,lesson:id,output:'ok: [localhost]',code:0}
  if(req.action==='check'){
   passed=[id]
   result.output='▶ GitHub Actions · push · main\n  test ← старт · run\n✓ test OK\n✓ Урок 01 зачтён'
  }
  break
 case '/api/outputs':result={};break
 default:throw Error(path)
 }
 return {ok:true,json:async()=>result}
}
try {
 w.eval(read('dist/app.js'))
 await delay(50)
 assert.equal($('toast').hidden,true,$('toast').textContent)
 assert.equal(d.querySelectorAll('button.lesson').length,15)
 assert.equal($('title').textContent,'Первый workflow')
 assert.match($('editor').textContent,/ci.py lint/)
 $('run').click()
 await delay(15)
 assert.match($('output').textContent,/ok: /)
 $('check').click()
 await delay(15)
 assert.equal(runs,2)
 assert.ok(!$('modal').open&&$('continue'))
 assert.match($('output').textContent,/✓ test OK/)
 assert.equal(solutions.length,0)
 assert.equal($('count').textContent,'1 / 15')
 for(let i=0;i<15;i++){
  d.querySelectorAll('button.lesson')[i].click()
  await delay(10)
  assert.equal($('num').textContent,'Урок '+String(i+1).padStart(2,'0'))
  assert.equal(d.querySelectorAll('.steps li').length,3)
  const guide=preparation[i],sample=samples.lessons[i]
  const lesson=read('../lessons/'+String(i+1).padStart(2,'0')+'.md')
  assert.equal(d.querySelectorAll('.guide-section').length,4)
  assert.ok(lesson.indexOf('## Перед практикой')<lesson.indexOf('## Задание'))
  assert.ok(lesson.indexOf('## Ожидаемый результат')<lesson.indexOf('## Подсказка'))
  assert.ok(lesson.includes(guide.transfer))
  for(const [key,meaning] of [...guide.tools,...guide.parts]){
   assert.ok(lesson.includes(key)&&lesson.includes(meaning),key)
   assert.ok($('reading').textContent.includes(key),key)
  }
  if(i===0)assert.equal(d.querySelectorAll('.guide-commands tr').length,5)
  assert.ok(sample.log.split('\n').some(line=>line.trim()===guide.evidence),guide.evidence)
  const snippets=excerpts(guide,sample.yaml).map(part=>part.text)
  if(guide.pattern)snippets.unshift(guide.pattern)
  assert.deepEqual(Array.from(d.querySelectorAll('.guide-section .yaml-box code'),el=>el.textContent),snippets)
  assert.equal(d.querySelectorAll('[data-scenario]').length,guide.cases?.length||0)
  if(guide.cases){
   for(const [key,meaning] of scenarioKeys(guide))assert.ok(lesson.includes(meaning)&&$('reading').textContent.includes(key))
  }
  assert.equal($('guessResult').textContent,'')
  const choices=d.querySelectorAll('[data-guess]')
  choices[1-guide.correct].click()
  assert.match($('guessResult').textContent,/^Проверь ещё раз/)
  choices[guide.correct].click()
  assert.ok($('guessResult').textContent.startsWith('Верно. '+guide.reason))
  const map=practiceMap[i],buttons=d.querySelectorAll('[data-point]')
  assert.equal(buttons.length,map.points.length)
  const beforeHint=lesson.split('## Подсказка')[0]
  assert.ok(beforeHint.includes(map.before)&&beforeHint.includes(map.why))
  assert.ok($('reading').textContent.includes(map.before))
  const starter=files('starters',String(i+1).padStart(2,'0'))['site.yml']
  $('findFields').click()
  for(const [j,[path,tip]] of map.points.entries()){
   const line=locatePoint(starter,path)
   assert.ok(line&&beforeHint.includes(pointLabel(path))&&beforeHint.includes(tip),path)
   assert.ok($('reading').textContent.includes(tip))
   assert.equal(buttons[j].dataset.point,path)
   assert.equal(locatePoint('# note\n'+starter,path),line+1)
   assert.equal(locatePoint('jobs:\n  unrelated:\n    run: other',path),null)
   $('openSample').click()
   buttons[j].click()
   assert.ok($('refBar').hidden)
   assert.equal(d.querySelector('.cm-activeLine').textContent,starter.split('\n')[line-1])
  }
  $('openSample').click()
  assert.ok(!$('refBar').hidden)
  d.querySelector('[data-work]').click()
  assert.ok($('refBar').hidden)
  assert.equal(solutions.length,i)
  const editable=Object.keys(files('starters',String(i+1).padStart(2,'0')))
  assert.equal(d.querySelectorAll('#fileTree [data-file]').length,editable.length*2+2)
  assert.equal(d.querySelectorAll('#fileTree [data-path]:not([aria-describedby])').length,0)
  const current=d.querySelector('#fileTabs .active').title
  const example='GitHub Actions',platform=example
  assert.deepEqual(editable,['site.yml'])
  assert.equal($('platform').textContent,platform)
  d.querySelector(`[data-file="examples/mini/${String(i+1).padStart(2,'0')}.yml"]`).click()
  assert.equal(d.querySelector('.file-platform').textContent,example)
  d.querySelector('[data-file="examples/intro/ci.py"]').click()
  assert.ok(!$('refBar').hidden&&$('reset').disabled)
  assert.equal(d.querySelector('.cm-content').getAttribute('contenteditable'),'false')
  $('backToWork').click()
  assert.equal(d.querySelector('#fileTabs .active').title,current)
  assert.ok($('refBar').hidden&&!$('reset').disabled)
  $('lessonSlides').click()
  assert.equal($('docPlatform').textContent,platform)
  assert.equal(w.location.hash,'#show/'+String(i+1).padStart(2,'0')+'/1')
  $('docClose').click()
  assert.ok($('docExample')&&$('docMistake'))
  for(const name of Array.from($('fileTabs').children).map(b=>b.title)){
   Array.from($('fileTabs').children).find(b=>b.title===name).click()
   assert.equal($('fileTabs').querySelector('.active').title,name)
   const label=name.endsWith('.py')?'Python · GitHub Actions':example
   assert.equal(d.querySelector('.file-platform').textContent,label,name)
  }
  for(const [id,key] of [['docExample',4],['docTry',7],['docMistake',5],['docSyntax',3]]){
   $(id).click()
   assert.ok(!$('docs').hidden)
   assert.ok(w.location.hash.endsWith('/'+key))
   $('docClose').click()
  }
  $('fromZero').click()
  assert.ok($('reading').textContent.length>1600)
  assert.ok($('tryExample'))
  assert.match($('reading').textContent,/Карта заготовки/)
  assert.match($('reading').textContent,/Разбор синтаксиса/)
  assert.ok($('reading').querySelectorAll('table').length>=3)
  assert.ok(!$('reading').textContent.includes('undefined'))
  assert.ok(!$('answer')&&!$('opt-answer'))
  const editor=$('editor').textContent
  const id=String(i+1).padStart(2,'0')
  $('tabs').children[2].click()
  assert.equal(solutions.length,i)
  assert.ok(!$('modal').open&&!$('opt-answer'))
  $('hintSyntax').click()
  assert.ok($('syntaxTable'))
  $('docClose').click()
  assert.equal(solutions.length,i)
  assert.equal($('answer').textContent,'Показать решение')
  assert.ok(!$('solution').hidden)
  assert.ok($('reading').querySelector('p').textContent.length>30)
  assert.ok(!$('reading').querySelector('pre'))
  $(i%2?'answer':'solution').click()
  await delay(10)
  assert.equal(solutions.length,i+1)
  assert.equal(solutions[i],id)
  assert.ok($('modal').open&&$('demo'))
  const expected=files('solutions',id)
  const names=['site.yml']
  assert.deepEqual(Array.from(d.querySelectorAll('[data-panel]'),panel=>panel.dataset.panel),names)
  assert.ok(d.querySelector('.change [data-jump]'))
  if(i===0){
   assert.equal(d.querySelector('.removed mark').textContent,'lint')
   assert.equal(d.querySelector('.added mark').textContent,'test')
   assert.equal(d.querySelector('[data-jump]').dataset.jump,'10')
  }
  assert.deepEqual(Array.from(d.querySelectorAll('#modalBody pre code'),el=>el.textContent),names.map(name=>expected[name]))
  $('close').click()
  assert.equal($('editor').textContent,editor)
  assert.equal($('count').textContent,'1 / 15')
  assert.equal(runs,2)
  $('tabs').children[0].click()
  $('tabs').children[2].click()
  assert.ok(!$('modal').open&&$('answer'))
  $('tabs').children[0].click()
 }
 $('submit').click()
 await delay(15)
 assert.ok($('missing')&&!d.querySelector('.complete'))
 assert.equal(d.querySelectorAll('.scoreRow.ok').length,1)
 $('close').click()
 passed=Array.from({length:15},(_,i)=>String(i+1).padStart(2,'0'))
 const last=passed.pop()
 $('submit').click()
 await delay(15)
 assert.equal(d.querySelectorAll('.scoreRow.ok').length,14)
 assert.ok(!d.querySelector('.complete')&&!$('studentName'))
 $('close').click()
 passed.push(last)
 $('submit').click()
 await delay(15)
 assert.ok(d.querySelector('.complete'))
 assert.match($('modalBody').textContent,/Курс пройден/)
 assert.equal(d.querySelectorAll('.scoreRow.ok').length,15)
 assert.ok($('studentName')&&$('studentGroup'))
 $('close').click()
 $('openDocs').click()
 $('docClass').click()
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'End'}))
 assert.equal(d.querySelectorAll('.v-done').length,15)
 assert.equal($('docPractice').textContent,'Итоги курса')
 $('docPractice').click()
 await delay(15)
 assert.ok($('docs').hidden&&$('modal').open&&d.querySelector('.complete'))
 $('close').click()
 $('guide').click()
 await delay(15)
 assert.equal($('toast').hidden,true,$('toast').textContent)
 assert.ok($('modalBody').textContent.includes('CI/CD'))
 console.log('15 lessons, file tabs, hints, on-demand solutions, console, progress and guide OK')
} finally {w.close()}
