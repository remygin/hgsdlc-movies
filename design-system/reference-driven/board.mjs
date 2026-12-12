import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
const ink='#152038', blue='#344ef0', cream='#faf8f1', yellow='#ffdc47', mint='#b5f6cf'
const out=fileURLToPath(new URL('../../output/phase63/',import.meta.url))
const tx=(x,y,n,s,color=ink)=>'<text x="'+x+'" y="'+y+'" font-size="'+n+'" font-family="Arial" font-weight="bold" letter-spacing="-2" fill="'+color+'">'+s+'</text>'
function block(x,y,w,h,r,c){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'}
const frame=(x,y,c,s)=>'<g transform="translate('+x+' '+y+')">'+block(0,0,640,360,0,c)+s+'</g>'
const person=(x,y,z,c)=>'<g transform="translate('+x+' '+y+')scale('+z+')rotate(9)">'+block(-69,-41,125,133,44,blue)+block(-42,-64,85,110,40,c)+block(-36,-112,82,74,37,'#f3a472')+block(-40,-117,90,36,22,ink)+block(-105,10,224,64,28,'#efe5cf')+block(-20,-32,102,65,11,ink)+'</g>'
const file=(x,y,z)=>'<g transform="translate('+x+' '+y+')rotate(-8)scale('+z+')">'+block(-128,-94,256,188,28,yellow)+tx(-103,29,81,'11:00')+'</g>'
const svg='<svg width="1296" height="736" xmlns="http://www.w3.org/2000/svg">'+frame(0,0,cream,tx(74,162,60,'Вы + AI')+person(452,190,1.15,yellow))+frame(656,0,blue,tx(41,188,50,'Где пример?','white')+file(471,166,1))+frame(0,376,mint,person(518,179,.75,'#ff8368')+file(118,178,.59)+tx(242,192,42,'HGSDLC'))+frame(656,376,cream,tx(32,122,40,'Агент')+tx(32,164,40,'готовит')+block(287,16,317,328,14,'#e7edef')+block(340,55,216,71,6,'white')+block(340,216,216,71,6,'white')+block(443,126,6,90,0,'#1db578'))+'</svg>'
await sharp(Buffer.from(svg)).flatten({background:'white'}).jpeg().toFile(out+'board.jpg')
