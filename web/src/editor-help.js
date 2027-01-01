import {StateEffect,StateField} from '@codemirror/state'
import {EditorView,keymap,showTooltip,tooltips,hoverTooltip,hasHoverTooltips,closeHoverTooltips} from '@codemirror/view'
import {BookOpen,X} from 'lucide'
import {explainSelection} from './editor-lookup.js'
import {inspectVariable,displayValue} from './variable-source.js'
import {variableCard} from './variable-card.js'
import './editor-help.css'

const setCard=StateEffect.define()
const card=StateField.define({
 create:()=>null,
 update(value,tr){
  if(tr.docChanged||tr.selection)return null
  for(const effect of tr.effects)if(effect.is(setCard))return effect.value
  return value
 },
 provide:field=>showTooltip.from(field)
})

function viewport(){
 const v=window.visualViewport
 const left=v?.offsetLeft||0,top=v?.offsetTop||0
 return {left:left+10,right:left+(v?.width||innerWidth)-10,
  top:Math.max(top,document.querySelector('header').getBoundingClientRect().bottom)+10,
  bottom:top+(v?.height||innerHeight)-10}
}

export function setupEditorHelp({icon,esc,context,openSource}){
 let timer
 function dismiss(view){
  const pending=!!timer
  clearTimeout(timer)
  timer=null
  if(!view||!view.state.field(card)&&!hasHoverTooltips(view.state))return pending
  view.dispatch({effects:[setCard.of(null),closeHoverTooltips]})
  return true
 }
 function attach(dom,view){
  dom.onmousedown=e=>e.preventDefault()
  dom.onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   dismiss(view)
   if(button.dataset.source)openSource(button.dataset.source,Number(button.dataset.line))
  }
 }
 function render(info){
  return variableCard(info,{icon,esc,lesson:context().lesson})
 }
 function hover(name){
  return hoverTooltip((view,pos,side)=>{
   if(view.state.field(card)||timer||view.dom.closest('[inert]'))return null
   const info=inspectVariable(context(),name,pos,side)
   if(!info)return null
   return {pos:info.from,end:info.to,above:true,arrow:true,create(){
    const dom=document.createElement('div')
    dom.id='variableHelp'
    dom.innerHTML=render(info)
    dom.querySelector('.var-title').insertAdjacentHTML('beforeend',`<button type="button" aria-label="Закрыть подсказку" title="Закрыть (Esc)">${icon(X,15)}</button>`)
    attach(dom,view)
    return {dom}
   }}
  },{hideOnChange:true,hoverTime:340,hideOn:tr=>tr.effects.some(e=>e.is(setCard))})
 }
 function tooltip(entry,range,info){
  return {pos:range.from,end:range.to,arrow:true,create(view){
   const dom=document.createElement('div')
   dom.id='editorHelp'
   dom.setAttribute('role','region')
   dom.setAttribute('aria-label','Справка по выделению')
   dom.innerHTML=`<div class="help-scroll">
    <div class="help-top">${icon(BookOpen,15)}${esc(entry?.kind||'Переменная CI/CD')}
     <button type="button" aria-label="Закрыть справку" title="Закрыть справку (Esc)">${icon(X,16)}</button>
    </div>
    ${info?render(info):''}
    ${entry?`<strong>${esc(entry.title)}</strong>
    <p>${esc(entry.definition)}</p>
    <div class="help-example">Пример</div>
    <pre><code>${esc(entry.example)}</code></pre>
    <p class="help-result">${esc(entry.explanation)}</p>`:''}
   </div>`
   // Keep the editor's focus and selection while reading or dismissing the card.
   attach(dom,view)
   return {dom,getCoords(){
    const start=view.coordsAtPos(range.from,1),end=view.coordsAtPos(range.to,-1)
    if(!start||!end)return start||end
    return {...start,bottom:end.bottom}
   }}
  }}
 }
 function extension(name){
  return [
   card,hover(name),tooltips({parent:document.body,tooltipSpace:viewport}),
   keymap.of([{key:'Escape',run:dismiss,stopPropagation:true}]),
   EditorView.focusChangeEffect.of((state,focused)=>!focused&&state.field(card)?setCard.of(null):null),
   EditorView.updateListener.of(({view,state,selectionSet,docChanged,focusChanged})=>{
    if(!selectionSet&&!docChanged&&!focusChanged)return
    clearTimeout(timer)
    timer=null
    const range=state.selection.main
    if(!selectionSet||docChanged||range.empty||state.selection.ranges.length!==1||range.to-range.from>100)return
    const line=state.doc.lineAt(range.from)
    if(range.to>line.to)return
    const entry=explainSelection(name,line.text,range.from-line.from,range.to-line.from)
    const selected=state.sliceDoc(range.from,range.to)
    const offset=selected.search(/[A-Za-z_]/)
    if(!entry&&offset<0)return
    // Wait for a drag or a series of Shift+Arrow keystrokes to settle.
    timer=setTimeout(()=>{
     timer=null
     if(!view.hasFocus||view.state.selection.main!==range)return
     const hit=offset<0?null:inspectVariable(context(),name,range.from+offset)
     const word=selected.trim().replace(/^\$?\{*\s*|\s*\}*$/g,'')
     const info=hit&&(word===hit.name||hit.name.split('.').includes(word))?hit:null
     if(!entry&&!info)return
     const spoken=entry?[entry.title,entry.definition,'Пример',entry.example,entry.explanation]:[]
     if(info)spoken.unshift(info.name,...info.rows.map(row=>[row.host,displayValue(row.value),row.source?.file].join(' ')))
     view.dispatch({effects:[
      setCard.of(tooltip(entry,range,info)),
      EditorView.announce.of(spoken.join('\n'))
     ]})
    },130)
   })
  ]
 }
 return {extension,dismiss}
}
