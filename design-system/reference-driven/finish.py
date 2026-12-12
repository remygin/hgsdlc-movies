"""Keep the HF video bitstream, replace dual mono with the original levelled mono."""
from pathlib import Path
import subprocess as sp,sys
D=Path(__file__).resolve().parent
O=D.parents[1]/'output/phase63'
take=sys.argv[1]
assert take in ['rough','review']
def ff(*args):sp.run(['ffmpeg','-loglevel','error','-y',*map(str,args)],check=True)
mp4=O/(take+'.mp4')
ff('-i',O/'qa'/mp4.name,'-i',O/'assets/mix.wav','-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',mp4)
def sheet(label,start,rate,cols,rows,width):
    ff('-ss',start,'-i',mp4,'-vf',f'fps={rate},scale={width}:-1,tile={cols}x{rows}:padding=3:color=0x202337','-frames:v',1,'-q:v',2,O/(take+label+'.jpg'))
sheet('',0,1,4,6,386)
sheet('-flip',4.65,10,5,5,294)
sheet('-folder',7.9,7,5,5,294)
sheet('-arrival',13.28,6,5,5,294)
if take=='review':
    F=O/'frames'
    F.mkdir(exist_ok=True,parents=True)
    for i,at in enumerate([1.98,3.8,5.51,7.53,9.34,12.79,15.77,18.3,20.72,23.28]):
        ff('-ss',at,'-i',mp4,'-frames:v',1,'-q:v',1,F/f'{i+1:02d}-{at}.jpg')
