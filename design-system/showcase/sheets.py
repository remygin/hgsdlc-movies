"""Decode exact frames for the colour review, silhouettes and cut inspection."""
import subprocess,sys
from pathlib import Path
O=Path(__file__).resolve().parents[2]/'output/phase7'
take=sys.argv[1]
def sheet(name,times,cols,width,mono=False):
    select='+'.join(f'eq(n,{round(t*30)})' for t in times)
    filters=f"select='{select}',scale={width}:-2,tile={cols}x{len(times)//cols}:padding=4:color=0x203438"
    if mono: filters+=',format=gray'
    path=O/(take+'-'+name+'.jpg')
    subprocess.run(['ffmpeg','-v','error','-y','-i',O/(take+'.mp4'),'-vf',filters,'-frames:v','1','-q:v','2',path],check=True)
sheet('contact',[1,3.8,7.17,11.38,15.95,18.86,22.26,25.44,28.6,32.64,34.2,36.69,39.61,41.8,45.83],3,544)
sheet('mono',[3.8,11.38,18.86,25.44,36.69,45.83],3,320,True)
sheet('cuts',[t+i/30 for t in (6,13,21,30,38) for i in (-18,-9,-3,0,6,12,24)],7,240)
sheet('sequence',[i+.48 for i in range(46)]+[45.8,45.96],6,270)
