import subprocess,parselmouth,numpy as np
ids="nihao xiexie zaijian baba mama gege meimei kaimen chi he shui fan pingguo niunai mianbao yao wo bu p_nihaomama p_xiexiebaba p_gegekaimen p_woyaoshui p_woyaochipingguo p_wobuyaomianbao".split()
st=[0,.835918,1.671837,2.586122,3.422041,4.257959,5.093878,5.929796,6.765714,7.68,8.515918,9.351837,10.109388,11.023673,12.016327,13.00898,13.766531,14.602449,15.36,16.770612,17.92,19.40898,20.48,21.890612,23.301224]
subprocess.run("ffmpeg -v error -y -i raw/zh.mp3 -ac 1 -ar 44100 raw/zh.wav",shell=True,check=True)
s=parselmouth.Sound("raw/zh.wav")
for i,w in enumerate(ids):
    p=s.extract_part(st[i],st[i+1]); pit=p.to_pitch(0.01,75,350); f=pit.selected_array['frequency']; it=p.to_intensity()
    v=[(t,x) for t,x in zip(pit.xs(),f) if x>0]
    if not v: print(w,'NO PITCH');continue
    k=np.linspace(0,len(v)-1,min(12,len(v))).astype(int)
    a=np.abs(p.values[0]); on=np.where(a>0.03*a.max())[0]/44100
    print(f"{w:18} dur{p.duration:.2f} sound {on[0]:.2f}-{on[-1]:.2f} peak{a.max():.2f}", ' '.join(f"{v[j][1]:.0f}" for j in k))
