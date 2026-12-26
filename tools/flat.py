import subprocess,parselmouth,numpy as np
subprocess.run("ffmpeg -v error -y -i raw/fix.mp3 -ac 1 -ar 44100 raw/fix.wav",shell=True,check=True)
s=parselmouth.Sound("raw/fix.wav");T=[0,2.115918,4.310204,6.347755,8.620408,10.736327,13.322449,16.091429,18.050612,20.819592,23.745306,26.749388,27.820408,28.969796,30.040816]
N="yi san mao hua shu basha yi san mao hua shu -shu -mao -hua".split()
x=s.values[0];SR=44100;W=441
rms=np.sqrt(np.array([ (x[i:i+W]**2).mean() for i in range(0,len(x)-W,W)]))
pit=s.to_pitch(0.01,75,350);pt=pit.xs();pf=pit.selected_array['frequency']
SEG=[]
for i,w in enumerate(N):
    a,b=int(T[i]*100),int(T[i+1]*100);loud=rms[a:b]>0.035*rms[a:b].max()
    j=0;segs=[]
    while j<len(loud):
        if loud[j]:
            k=j
            while k<len(loud) and loud[k:k+5].any(): k+=1
            if k-j>10: segs.append(((a+j)/100,(a+k)/100))
            j=k
        j+=1
    for q,(u,v) in enumerate(segs):
        f=[y for t,y in zip(pt,pf) if u<=t<=v and y>0]
        k=np.linspace(0,len(f)-1,min(10,len(f))).astype(int)
        SEG.append((w,u,v));
        if __name__=='__main__': print(f"{w:6}{i}.{q} {u:.2f}-{v:.2f}",' '.join(f"{f[m]:.0f}" for m in k))
