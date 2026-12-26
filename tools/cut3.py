import subprocess,parselmouth,numpy as np,os
from scipy.io import wavfile
exec(open('tools/zh.py').read().split("s=parselmouth")[0])
SR=44100
def load(p): 
    subprocess.run(f"ffmpeg -v error -y -i raw/{p}.mp3 -ac 1 -ar {SR} raw/{p}.wav",shell=True,check=True)
    return wavfile.read(f"raw/{p}.wav")[1].astype(float)/32768
def save(x,out,slow=False):
    a=np.abs(x);on=np.where(a>0.02*a.max())[0];pad=int(.1*SR)
    x=x[max(0,on[0]-int(.02*SR)):on[-1]+int(.03*SR)].copy()
    f=int(.008*SR);x[:f]*=np.linspace(0,1,f);x[-f:]*=np.linspace(1,0,f)
    act=x[np.abs(x)>0.05*np.abs(x).max()];x*=min(0.16/np.sqrt((act**2).mean()),0.93/np.abs(x).max())
    x=np.r_[np.zeros(pad),x,np.zeros(pad)]
    wavfile.write('raw/t.wav',SR,(x*32767).astype(np.int16))
    subprocess.run(f"ffmpeg -v error -y -i raw/t.wav -ac 1 -b:a 64k {out}.mp3",shell=True,check=True)
    if slow: subprocess.run(f"ffmpeg -v error -y -i raw/t.wav -af atempo=0.7 -ac 1 -b:a 64k {out}_slow.mp3",shell=True,check=True)

import sys;sys.path.insert(0,'tools');from more import *
os.makedirs('clips/zh',exist_ok=True);os.makedirs('clips/en',exist_ok=True)
z=load('zh2');f=load('fix');e=load('en3')
cut=lambda x,a,b:x[int(a*SR):int(b*SR)]
for i,w in enumerate(ZH): save(cut(z,ZT[i],ZT[i+1]),f'clips/zh/{w}',True)
# Flat first tones, taken from repeated words; the market from inside its phrase.
for w,a,b in [('yi',.70,1.12),('san',3.38,3.90),('mao',18.69,19.17),('hua',6.37,6.95),('shu',8.63,9.29)]: save(cut(f,a,b),f'clips/zh/{w}',True)
save(cut(z,37.903673+.425,37.903673+.95),'clips/zh/basha',True)
for i,w in enumerate(EN): save(cut(e,ET[i],ET[i+1]),f'clips/en/{w}')
import parselmouth
for w in 'yi san mao hua shu basha'.split():
    subprocess.run(f'ffmpeg -v error -y -i clips/zh/{w}.mp3 raw/c.wav',shell=True)
    v=[round(x) for x in parselmouth.Sound('raw/c.wav').to_pitch(.01,75,350).selected_array['frequency'] if x>0];print(w,v[::max(1,len(v)//9)])
