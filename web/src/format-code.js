export function formatCode(text,esc){
  return text.split('\n').map(line=>{
   if(line.trim().startsWith('#'))return '<i>'+esc(line)+'</i>'
   const key=line.match(/^(\s*(?:- )?[\w.-]+:)(.*)$/)
   const part=(key?key[2]:line).split(/(\$\{\{.*?\}\}|\$\{PY\}|\$CI_[A-Z_]+|github\.(?:ref|event_name)|==|&&|@v\d+)/g).map((token,i)=>i%2?`<em>${esc(token)}</em>`:esc(token)).join('')
   return (key?'<b>'+esc(key[1])+'</b>':'')+part
  }).join('\n')
 }
