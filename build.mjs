import {createHash} from 'node:crypto'
import {readFileSync as file,writeFileSync as write} from 'node:fs'

const read = path => file(path,'utf8').replaceAll('\r\n','\n')
const dep = path => read('node_modules/'+path)
const notices = [
  read('vendor/QR-MIT.txt'),
  dep('lucide-static/LICENSE'),
  dep('@fontsource-variable/manrope/LICENSE')
].join('\n\n')
const css = read('src/style.css').replace('__FONT__',file('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2').toString('base64'))
const code = ['app','connect','media','work'].map(name=>read('src/'+name+'.js')).join('\n')
const js = dep('qrcode-generator/dist/qrcode.js')+'\n;(()=>{\n'+code+'\n})()\n'
const hash = 'sha256-'+createHash('sha256').update(js).digest('base64')
const page = read('src/page.html')
  .replace(/@([a-z0-9-]+)/g,(_,name)=>dep('lucide-static/icons/'+name+'.svg').replace('<svg','<svg aria-hidden="true" focusable="false"'))
  .replace('__NOTICES__',()=>notices.replaceAll('&','&amp;').replaceAll('<','&lt;'))
  .replace('__STYLE__',()=>css)
  .replace('__HASH__',hash)
  .replace('__SCRIPT__',()=>js)
if(process.argv.includes('--check')) {
  if(read('index.html')!==page) throw Error('Bitte npm run build ausführen.')
} else write('index.html',page)
