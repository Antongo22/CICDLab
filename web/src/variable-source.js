import {parseDocument,isMap,isSeq,isScalar,LineCounter} from 'yaml'

export const displayValue=v=>typeof v==='string'?v||'""':JSON.stringify(v)
const values=node=>isSeq(node)?node.items.filter(isScalar).map(v=>v.value):[]
const get=(node,...keys)=>node?.getIn?.(keys,true)
const source=(file,line,kind)=>({file,line,kind})
const row=(host,value,source,detail)=>({host,value,source,detail,missing:value===undefined})
const program='examples/intro/ci.py'
const lineOf=(text,pattern)=>text.split('\n').findIndex(line=>pattern.test(line))+1
const token=/github\.(?:event_name|ref)|matrix\.py|CI_PIPELINE_SOURCE|CI_COMMIT_BRANCH|[A-Za-z_][\w-]*/g
let cached
function parsed(text){
 if(cached?.text===text)return cached
 const counter=new LineCounter()
 const doc=parseDocument(text,{lineCounter:counter,logLevel:'silent'})
 const line=node=>node?.range?counter.linePos(node.range[0]).line:1
 return cached={text,doc,line}
}
// Record only values printed by a successful run of the student's own configuration.
export function observeRun(output){
 const result=Object.create(null)
 let record,job
 for(const line of output.split('\n')){
  const file=line.match(/^Файл · (site\.yml|\.gitlab-ci\.yml)$/)
  if(file){record=result[file[1]]={variants:new Map()};job=null;continue}
  if(!record)continue
  const label=line.match(/^  ([\w-]+) \[([^\]]+)\] ← /)
  if(label)job=label[1]+' '+label[2]
  else if(line.includes(' ← '))job=null
  const variant=line.match(/^    (?:python|Образ в модели) · (.+)$/)
  if(job&&variant)record.variants.set(job,variant[1])
  const room=line.match(/^dist\/index.html · серверная (\d{3})$/)
  if(room)record.room=room[1]
 }
 return result
}
export function inspectVariable({lesson,files,references,params={},observations},file,pos,side=1){
 const text=files[file]??references[file]?.text
 if(!text)return
 const hit=Array.from(text.matchAll(token)).find(m=>m.index<=pos&&pos<=m.index+m[0].length&&
  !(m.index===pos&&side<0)&&!(pos===m.index+m[0].length&&side>0))
 if(!hit)return
 const name=hit[0],from=hit.index,to=from+name.length
 const current=text.slice(text.lastIndexOf('\n',from-1)+1,text.indexOf('\n',to)<0?undefined:text.indexOf('\n',to))
 if(current.trimStart().startsWith('#'))return
 const info=(rows,note)=>({name,from,to,rows,note})
 const py=references[program]?.text||''
 const mini=file.startsWith('examples/mini/')
 if(file===program){
  if(!['ROOM','FAULT'].includes(name))return
  const rows=Object.keys(files).flatMap(f=>{
   const result=inspectConfig(f,files[f],name,0,false)
   return result?.rows.map(r=>({...r,host:f+' · '+r.host}))||[]
  })
  return info(rows,'Предпросмотр для рабочих файлов, без выполнения программы.')
 }
 if(!['ROOM','FAULT','PY','py','matrix.py','github.ref','github.event_name','CI_PIPELINE_SOURCE','CI_COMMIT_BRANCH','image','python-version','build','verify','lint','test','release','deploy','preview','manual'].includes(name))return
 if(name==='py'&&text[from-1]==='.')return
 if(/python ci\.py /.test(current)&&['build','verify','lint','test','release'].includes(name)){
  const line=lineOf(py,new RegExp('^def '+name+'\\('))
  if(line)return info([row('Режим ci.py',name,source(program,line,'Функция, которую запустит Python'))])
 }
 return inspectConfig(file,text,name,from,mini)
 function inspectConfig(key,yaml,field,offset,demo){
  const gh=key.endsWith('site.yml')||(demo&&+lesson<=7)
  const p=demo?{}:params
  const event=p.event??(gh&&['07','15'].includes(lesson)?'manual':'push')
  const branch=p.branch??(demo?'release':'main')
  const reason=demo?'Событие учебного примера':'Параметры запуска · event='+event+' · branch='+branch
  const eventValues={
   'github.event_name':{push:'push',request:'pull_request',manual:'workflow_dispatch'}[event],
   'github.ref':event==='request'?'refs/pull/1/merge':'refs/heads/'+branch,
   CI_PIPELINE_SOURCE:{push:'push',request:'merge_request_event',manual:'web'}[event],
   CI_COMMIT_BRANCH:event==='request'?undefined:branch,
   FAULT:p.fault??'0'
  }
  if(Object.hasOwn(eventValues,field)){
   return info([row(gh?'GitHub':'GitLab',eventValues[field],{kind:reason})],
    field==='CI_COMMIT_BRANCH'&&event==='request'?'В запросе на слияние эта переменная отсутствует.':'Модель запуска. У проверки свои входные данные.')
  }
  if(!gh&&field==='manual'){
   const approve=p.approve??(demo||['14','15'].includes(lesson)?'1':'0')
   return info([row('Если правило сработает',approve==='1'?'Подтверждено':'Ожидание',{kind:'Параметр approve='+approve})])
  }
  let parsedFile
  try{parsedFile=parsed(yaml)}catch{return}
  const {doc,line}=parsedFile
  if(doc.errors.length||!isMap(doc.contents))return info([row('Ошибка YAML',undefined,{kind:'Закончи запись и проверь отступы.'})])
  const jobs=gh?get(doc,'jobs'):doc.contents
  const job=isMap(jobs)&&jobs.items.find(pair=>pair.value?.range&&offset>=pair.key.range[0]&&offset<pair.value.range[1])
  const label=job?.key?.value||'Все задания'
  const node=job?.value
  if(field==='ROOM'){
   const area=gh?'env':'variables'
   const room=get(doc,area,'ROOM')
   const fallback=source(program,lineOf(py,/os.getenv\("ROOM"/),'Если ROOM отсутствует, ci.py берёт 204')
   const value=room?room.value:'204'
   const item=row('Все задания',value,room?source(key,line(room),area+' → ROOM'):fallback)
   item.observed=observations?.[key]?.room===value&&value!==undefined
   if(room)item.previous={value:'204',source:fallback}
   return info([item],typeof value!=='string'||!/^[1-9]\d{2}$/.test(value)?'Ожидается строка из трёх цифр, первая не ноль.':'build, verify и release читают один номер.')
  }
  if(['build','test','preview','lint','deploy'].includes(field)){
   const target=isMap(jobs)&&jobs.items.find(pair=>pair.key?.value===field)
   if(!target)return
   return info([row('Задание',field,source(key,line(target.key),'Определение в этом файле'))])
  }
  if(!['py','PY','matrix.py','image','python-version'].includes(field))return
  const axis=gh?'py':'PY'
  const matrix=get(node,'parallel','matrix')
  const paths=gh?[get(node,'strategy','matrix','py')]:isSeq(matrix)?matrix.items.map(r=>get(r,'PY')):[]
  const variants=paths.flatMap(seq=>values(seq).map(value=>({value,seq})))
  const image=get(node,'image')??get(doc,'default','image')
  let selected
  if(gh&&isSeq(get(node,'steps')))selected=get(node,'steps').items.map(s=>get(s,'with','python-version')).find(Boolean)
  const setting=gh?selected:image
  const settingSource=source(key,line(setting),gh?'Параметр действия setup-python':get(node,'image')?'Собственный образ задания':'Общий образ из default')
  if(!variants.length){
   if(['image','python-version'].includes(field)&&setting)return info([row(label,setting.value,settingSource)])
   return info([row(label,undefined,{kind:'В этом задании нет значений оси '+axis})])
  }
  const rows=variants.map(({value,seq})=>{
   const configured=String(setting?.value??'')
   const result=gh?configured.replace(/^\$\{\{\s*matrix\.py\s*\}\}$/,()=>value):configured.replaceAll('${PY}',()=>value)
   const title=label+' · '+axis+' = '+value
   const item=row(title,result||value,source(key,line(seq),'Значение из матрицы '+axis),
    setting?(gh?'Выбранная версия Python':'Образ после подстановки'):'Значение оси ещё не передано действию')
   item.observed=observations?.[key]?.variants.get(label+' '+value)===result
   return item
  })
  return info(rows,setting&&rows.length>1&&new Set(rows.map(r=>r.value)).size===1?'Все копии получили одинаковое значение. Проверь подстановку.':'Предпросмотр копий задания по текущему YAML.')
 }
}
