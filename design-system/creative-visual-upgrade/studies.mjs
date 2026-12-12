import sharp from 'sharp'
import fs from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('.',import.meta.url))
const ui=await sharp(dir+'../../output/style-bake-off/ui/flow-editor.png').extract({left:1116,top:394,width:614,height:212}).png().toBuffer()
const strokes=Array.from({length:80},(_,i)=>`<path d="M${-35+i*2} 585 C${110+i} 40 1040 ${270+i*4} 761 94 S${380+i*4} 627 1100 205" stroke="url(#s)" stroke-width="1.7" fill="none"/>`).join('')
const boards=[
 ['e','#080910',`<defs><linearGradient id="s" x2="0.9" y2="0.3"><stop stop-color="#122186"/><stop offset=".42" stop-color="#649ffe"/><stop offset=".68" stop-color="#ffdec0"/><stop offset=".88" stop-color="#463fdd"/></linearGradient></defs>${strokes}<text x="60" y="185" fill="white" font-size="118" letter-spacing="-6">Поток</text>`],
 ['f','#f4eaca',`<text x="37" y="244" font-size="228" font-weight="900" letter-spacing="-15">ПРИМЕР</text><g transform="translate(-65 332) rotate(-8)"><rect width="1150" height="145" fill="#fc452b"/><text x="170" y="112" font-size="106" font-weight="bold">ВТОРОЙ ДУБЛЬ</text></g><circle cx="825" cy="413" r="95" fill="#10120f"/><path d="M775 410l40 40 60-80" stroke="#f4eaca" fill="none" stroke-width="15"/>`],
 ['g','#d6e5e6',`<g transform="translate(145 198) rotate(-8)">${[3,2,1].map(i=>`<rect x="${i*25}" y="${33*i}" width="614" height="212" rx="14" fill="${['','#faffff','#00b681','#aec0c8'][i]}"/>`).join('')}<image width="614" height="212" href="data:image/png;base64,${ui.toString('base64')}"/></g><text x="590" y="483" font-size="46">Проверка</text>`]]
for(const [id,bg,art] of boards)await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" font-family="Arial"><rect width="960" height="540" fill="${bg}"/>${art}</svg>`)).jpeg({quality:93}).toFile(dir+'concept-'+id+'/study.jpg')
