"""Preserve original 48 kHz mono guide and picture without the renderer's dual-mono gain."""
from pathlib import Path
import subprocess as sp
import sys
out=Path(__file__).resolve().parents[3]/'output/style-bake-off'
guide=out/'guide-mono.m4a'
sp.run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-i',str(out/'guide.wav'),'-vn','-c:a','aac','-b:a','160k','-ac','1','-ar','48000',str(guide)],check=True)
for k in (sys.argv[1:] or list('abcd')):
    if k not in list('abcd'): raise ValueError(k)
    movie=out/f'concept-{k}.mp4'
    temp=out/f'.concept-{k}-mix.mp4'
    sp.run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-i',str(movie),'-i',str(guide),'-map','0:v:0','-map','1:a:0','-c','copy','-map_metadata','-1','-movflags','+faststart',str(temp)],check=True)
    temp.replace(movie)
