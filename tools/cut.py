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
z=load('zh')
for i,w in enumerate(ids):
    if w!='he': save(z[int(st[i]*SR):int(st[i+1]*SR)],f'audio/zh/{w}',True)
h=load('he');save(h[int((6.164898+.05)*SR):int((6.164898+.50)*SR)],'audio/zh/he',True)
en="welcome meet find say both saynomic order parcel night nihao xiexie zaijian baba mama gege meimei kaimen chi he shui fan pingguo niunai mianbao yao p_nihaomama p_xiexiebaba p_gegekaimen p_woyaoshui p_woyaochipingguo p_wobuyaomianbao q_octopus a_octopus q_clownfish a_clownfish q_seahorse a_seahorse q_starfish a_starfish".split()
es=[0,4.675918,6.4,7.967347,10.475102,13.635918,16.404898,18.285714,20.793469,24.999184,25.756735,26.67102,27.506939,28.342857,29.257143,30.406531,31.712653,33.123265,33.880816,34.638367,35.474286,36.310204,37.067755,37.903673,38.739592,40.150204,41.299592,42.788571,45.061224,46.628571,48.352653,50.155102,53.002449,57.991837,60.760816,64.731429,68.440816,72.071837,74.34449,78.315102]
assert len(en)+1==len(es)
e=load('en')
for i,w in enumerate(en): save(e[int(es[i]*SR):int(es[i+1]*SR)],f'audio/en/{w}')
s=parselmouth.Sound('raw/he.wav')
p=parselmouth.Sound(subprocess.run("ffmpeg -v error -y -i audio/zh/he.mp3 raw/c.wav",shell=True) and 'raw/c.wav').to_pitch(0.01,75,350)
print('he',[round(v) for v in p.selected_array['frequency'] if v>0][::3])
