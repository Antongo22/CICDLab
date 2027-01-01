import {ArrowUpRight,Braces,Server} from 'lucide'
import {displayValue} from './variable-source.js'

export function variableCard(info,{esc,icon,lesson}){
 const path=file=>file.includes('/')?file:'work/'+lesson+'/'+file
 function source(src){
  if(!src?.file)return ''
  const link=path(src.file)+(src.line?':'+src.line:'')
  return `<button type="button" class="var-link" data-source="${esc(src.file)}" data-line="${src.line||1}" aria-label="Открыть ${esc(link)}">${esc(link)}${icon(ArrowUpRight,13)}</button>`
 }
 function row(r){
  const value=r.missing?'Не задано':r.dynamic&&!r.observed?'Зависит от запуска':displayValue(r.value)
  const kind=r.source?.kind||'В доступных файлах определения нет'
  const previous=r.previous
  return `<div class="var-row">
   <div class="var-result"><b>${icon(Server,14)}${esc(r.host)}</b><samp class="${r.value===undefined?'var-pending':''}">${esc(value)}</samp></div>
   <div class="var-origin">${esc(kind)}${r.observed?' · последний запуск':''}</div>
   ${source(r.source)}
   ${previous?`<div class="var-previous">Вместо ${previous.value!==undefined?'<samp>'+esc(displayValue(previous.value))+'</samp> из ':''}${source(previous.source)||esc(previous.source.kind)}</div>`:''}
  </div>`
 }
 const notes=[...new Set([...info.rows.map(r=>r.detail),info.note].filter(Boolean))]
 return `<div class="var-card" role="region" aria-label="Значения переменной ${esc(info.name)}">
  <div class="var-title">${icon(Braces,17)}<b>${esc(info.name)}</b><span>Предпросмотр</span></div>
  ${info.rows.map(row).join('')}
  ${notes.map(n=>'<div class="var-note">'+esc(n)+'</div>').join('')}
 </div>`
}
