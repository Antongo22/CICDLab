import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import samples from './src/samples.json' with {type:'json'}
import {syntax} from './src/syntax.js'
import {terms} from './src/terms.js'
import {experiments} from './src/experiments.js'
import {full,lessonPlan,sections,address} from './src/deck.js'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window,d=w.document,$=id=>d.getElementById(id)
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.HTMLDialogElement.prototype.close ??= function(){this.open=false}
function checkReference(page){
 const url=w.location.hash
 $('docParse').click()
 assert.ok($('syntaxDialog').open)
 assert.equal(+$('syntaxLesson').value,page.lesson)
 if(page.syntaxPart)assert.equal(d.querySelector('#syntaxBody [aria-pressed=true]').textContent,page.syntaxPart)
 $('syntaxClose').click()
 assert.ok(!$('syntaxDialog').open)
 assert.equal(w.location.hash,url)
}
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.fetch=async path=>({ok:true,json:async()=>path==='/api/state'?{passed:[]}:
 {text:read('../lessons/01.md'),files:{'site.yml':'on: push'},outputs:{}}})
try {
 w.eval(read('dist/app.js'))
 await delay(50)
 assert.equal(lessonPlan.length,45)
 assert.equal(full.length,154)
 assert.equal(new Set(full.map(address)).size,full.length)
 assert.equal(experiments.length,15)
 for(let n=1;n<=15;n++){
  const group=full.filter(p=>p.id===String(n).padStart(2,'0'))
  assert.deepEqual(group.map(p=>p.tab),['Задача','Пример','Синтаксис','Строки','Ход','Опыт','Ошибка','Вопрос','Практика'])
 }
 lessonPlan.forEach((card,i)=>assert.equal(card.interval,(i*2)+'–'+(i*2+2)+' мин'))
 assert.equal(terms.length,68)
 assert.equal(new Set(lessonPlan.map(address)).size,45)
 assert.equal(sections.reduce((sum,s)=>sum+s.minutes,0),90)
 $('openDocs').click()
 $('docLessons').click()
 const search=d.querySelector('#docPicker input')
 for(const [term,ids] of [['GitHub',[1,2,3,4,5,6,7,15]],['GitLab',[8,9,10,11,12,13,14,15]]]){
  search.value=term
  search.oninput()
  assert.deepEqual(Array.from(d.querySelectorAll('#docPicker [data-open-lesson]:not([hidden])'),el=>+el.dataset.openLesson),ids)
 }
 d.querySelector('#docPicker .modalHead button').click()
 for(const page of full){
  assert.equal($('slideTitle').textContent,page.title)
  assert.ok(page.question && page.notes && page.answer)
  assert.ok(!d.querySelector('#docPage').textContent.includes('undefined'))
  $('docReveal').click()
  assert.equal($('docAnswer').hidden,false)
  $('docReveal').click()
  checkReference(page)
  if(page.visual.type==='syntax'){
   const sample=samples.lessons[page.lesson-1]
   $('docOutput').click()
   assert.ok($('viewHeading').textContent.includes(page.lesson<=7?'GitHub Actions':'GitLab CI/CD'))
   assert.equal(d.querySelector('.view-output pre').textContent,sample.log)
   const select=d.querySelector('#lessonView select')
   assert.equal(select.options.length,1+Object.keys(sample.files).length)
   for(const [i,text] of Object.values(sample.files).entries()){
    select.selectedIndex=i+1
    select.onchange()
    assert.equal(d.querySelector('.view-output pre').textContent,text)
   }
   d.querySelector('[data-view="theory"]').click()
   assert.ok(d.querySelector('.view-body .reading').textContent.length>40)
   $('closeView').click()
   const parts=syntax[page.lesson-1]
   const buttons=d.querySelectorAll('#docPage [data-part]')
   assert.equal(buttons.length,parts.length)
   assert.ok(parts.length>=3)
   assert.equal(parts.at(-1).tab,'Журнал')
   for(const [i,p] of parts.entries()){
    buttons[i].click()
    assert.equal(buttons[i].getAttribute('aria-pressed'),'true')
    assert.deepEqual(Array.from($('syntaxTable').querySelectorAll('td'),el=>el.textContent),p.rows.flat())
    for(const row of $('syntaxTable').querySelectorAll('tr:has(td)')){
     row.focus()
     assert.ok(row.classList.contains('linked-row'))
     assert.ok(d.querySelector('#docPage .linked-code .marked'))
    }
    $('syntaxExample').click()
    assert.ok($('syntaxTable').hidden&&!$('syntaxCode').hidden)
    assert.deepEqual(Array.from($('syntaxCode').querySelectorAll('pre'),el=>el.textContent),[p.code,p.out])
    $('docParse').click()
    assert.equal(d.querySelector('#syntaxBody [aria-pressed=true]').textContent,p.tab)
    $('syntaxClose').click()
    $('syntaxExplain').click()
    assert.ok(!$('syntaxTable').hidden&&$('syntaxCode').hidden)
   }
  }
  if(page.visual.type==='walk'){
   const lines=page.visual.text.split('\n')
   for(let i=1;i<=lines.length;i++){
    const line=d.querySelector('[data-line="'+i+'"]')
    line.click()
    assert.ok(line.classList.contains('marked'),page.title+' line '+i)
   }
  }
  if(page.visual.type==='experiment'){
   const v=page.visual
   const inputs=v.fields.map(f=>f.value??0)
   const result=()=>[$('vSource').textContent,$('vOutput').textContent,$('vStatus').textContent]
   const initial=result()
   assert.deepEqual(initial,v.compute(...inputs))
   for(const button of d.querySelectorAll('button[data-index]')){
    button.click()
    inputs[button.dataset.index]=+button.dataset.value
    assert.deepEqual(result(),v.compute(...inputs))
   }
   for(const el of d.querySelectorAll('input[data-index]')){
    el.value='000'
    inputs[el.dataset.index]='000'
    el.dispatchEvent(new w.Event('input'))
    assert.deepEqual(result(),v.compute(...inputs))
   }
   $('vReset').click()
   assert.deepEqual(result(),initial)
  }
  $('docNext').click()
 }
 $('docClass').click()
 for(const page of lessonPlan){
  assert.equal($('slideTitle').textContent,page.title)
  checkReference(page)
  $('docDeep').click()
  $('docClass').click()
  assert.equal($('slideTitle').textContent,page.title)
  $('docNext').click()
 }
 $('docTerms').click()
 assert.equal(d.querySelectorAll('#termList dt').length,terms.length)
 console.log(full.length+' slides, 45-slide class, navigation, examples and glossary OK')
} finally {w.close()}
