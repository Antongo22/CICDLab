export const lessonPlatform=()=> 'GitHub Actions'
export const examplePlatform=lessonPlatform
export const workFiles=files=>Object.keys(files)
export const filePlatform=path=>path.endsWith('.py')?'Python · GitHub Actions':lessonPlatform()
