import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inspectVariable} from './src/variable-source.js'
import {explainSelection} from './src/editor-lookup.js'
import {references,describeTreePath} from './src/file-tree-guide.js'
import {linkedCode} from './src/linked-code.js'
import {syntax} from './src/syntax.js'
import samples from './src/samples.json' with {type:'json'}
const read=path=>readFileSync('../'+path,'utf8')
function inspect(lesson,name,word,params={},rewrite=s=>s){
 const text=rewrite(read('solutions/'+lesson+'/'+name))
 const pos=text.indexOf(word)
 assert.ok(pos>=0,word)
 return inspectVariable({lesson,files:{[name]:text},references:references(lesson,{}),params},name,pos)
}
const gh='site.yml',gl='.gitlab-ci.yml'
assert.deepEqual(inspect('04',gh,'matrix.py').rows.map(r=>r.value),['3.13','3.14'])
assert.deepEqual(inspect('11',gl,'PY').rows.map(r=>r.value),['python:3.13-slim','python:3.14-slim'])
assert.equal(inspect('07',gh,'github.event_name').rows[0].value,'workflow_dispatch')
assert.equal(inspect('07',gh,'github.ref',{event:'request'}).rows[0].value,'refs/pull/1/merge')
assert.equal(inspect('09',gl,'CI_PIPELINE_SOURCE',{event:'manual'}).rows[0].value,'web')
assert.ok(inspect('09',gl,'CI_COMMIT_BRANCH',{event:'request'}).rows[0].missing)
assert.equal(inspect('14',gl,'manual',{approve:'0'}).rows[0].value,'Ожидание')
assert.equal(inspect('15',gh,'ROOM',{},s=>s.replace('"305"','"507"')).rows[0].value,'507')
assert.match(inspect('15',gh,'ROOM',{},s=>s+'[').rows[0].host,/Ошибка/)
for(const file of [gh,gl]){
 const room=inspect('15',file,'ROOM').rows[0]
 assert.match(read('solutions/15/'+file).split('\n')[room.source.line-1],/ROOM/)
 assert.match(samples.program.split('\n')[room.previous.source.line-1],/getenv\("ROOM"/)
}
for(const word of ['needs','runs-on','checkout','ROOM','if','matrix.py','${PY}','rules','==','&&','artifacts','script','manual','when','image','verify','release']){
 const help=explainSelection(gh,word,0,word.length)
 assert.ok(help?.definition&&help.example&&help.explanation,word)
}
assert.equal(samples.program,read('examples/intro/ci.py'))
for(const [i,group] of syntax.entries()){
 const id=String(i+1).padStart(2,'0')
 assert.equal(samples.lessons[i].yaml,read('examples/mini/'+id+'.yml'))
 for(const key of Object.keys(references(id,{})))assert.ok(describeTreePath(key,id)[1])
 for(const [index,part] of group.entries()){
  const {text,lines}=linkedCode(i+1,index)
  assert.equal(lines.length,part.rows.length)
  for(const k of lines.flat())assert.ok(text.split('\n')[k-1]?.trim(),id+' '+part.tab+' '+k)
 }
}
console.log('Variable sources, selection help, teaching files and linked lines OK')
