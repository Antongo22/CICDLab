const github='GitHub Actions',gitlab='GitLab CI/CD'

// The final assignment uses two pipelines, but its standalone example uses GitLab.
export const examplePlatform=n=>Number(n)<=7?github:gitlab
export const lessonPlatform=n=>Number(n)===15?'GitHub + GitLab':examplePlatform(n)

export const workFiles=files=>Object.keys(files).sort((a,b)=>Number(b==='site.yml')-Number(a==='site.yml'))

export function filePlatform(path){
 const mini=path.match(/^examples\/mini\/(\d+)\.yml$/)
 if(mini)return examplePlatform(mini[1])
 if(path.endsWith('.py'))return 'Python · обе платформы'
 return path.endsWith('site.yml')?github:gitlab
}
