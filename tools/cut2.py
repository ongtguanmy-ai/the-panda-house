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

e=load('en2');en='welcome night pop peek catch hooray wow youdidit yum oops'.split()
es=[0,4.832653,8.96,10.684082,13.270204,14.680816,15.751837,16.822857,18.233469,20.035918,22.073469]
for i,w in enumerate(en): save(e[int(es[i]*SR):int(es[i+1]*SR)],f'audio/en/{w}')
