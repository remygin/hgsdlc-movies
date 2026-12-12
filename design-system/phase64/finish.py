"""Keep the HF video bitstream, replace dual mono with the original levelled mono."""
from pathlib import Path
import subprocess as sp,sys
D=Path(__file__).resolve().parent
O=D.parents[1]/'output/phase64'
take=sys.argv[1]
assert take in ['rough','review']
def ff(*args):sp.run(['ffmpeg','-loglevel','error','-y',*map(str,args)],check=True)
mp4=O/(take+'.mp4')
ff('-i',O/'qa'/mp4.name,'-i',O/'audio/voice.wav','-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',mp4)
def sheet(label,start,rate,cols,rows,width):
    ff('-ss',start,'-i',mp4,'-vf',f'fps={rate},scale={width}:-1,tile={cols}x{rows}:padding=3:color=0x202337','-frames:v',1,'-q:v',2,O/(take+label+'.jpg'))
sheet('',0,1,4,8,384)
sheet('-mono',0,1,4,8,196)
ff('-i',O/(take+'-mono.jpg'),'-vf','format=gray','-frames:v',1,O/(take+'-gray.jpg'))
for label,t in [('turn',14.1),('transfer',20.85),('end',25.3)]:sheet('-'+label,t,8,4,3,308)
if take=='review':
    ff('-i',mp4,'-vf',"select='"+'+'.join(f'eq(n,{round(t*30)})' for t in [1.1,3.3,6.1,10.4,13.8,15.96,17.6,20.8,22.4,24.8,28.1,31.7])+"',scale=560:-2,tile=3x4:padding=5:color=0x161624",'-frames:v',1,'-q:v',1,O/'contact.jpg')
