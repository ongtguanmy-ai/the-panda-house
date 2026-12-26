# Third batch: words in recording order, and where each turn starts (Mandarin, English, Mandarin...).
import subprocess,parselmouth,numpy as np
A="tou yanjing bizi zuiba erduo shou jiao toufa yachi duzi chuang deng shuijiao wanan zaoan yifu xiezi maozi kuzi yueliang".split()
B="liu qi ba jiu shi lvse baise heise chengse zise laohu daxiang houzi shizi changjinglu she ji niu ma zhu".split()
C="mian tang_soup cha tang_sweet bing dangao xigua liulian la bao taiyang xiayu hai che feiji chuan pao tiao youyong re p_xiongmaoshuijiao p_wanan p_zaoan p_woyaohecha p_woyaochimian p_wobuyaola p_houzichixiangjiao p_woquyouyong p_tuzitiao p_wokanfeiji p_liulianhaochi".split()
T={'d1':[0,1.52,2.8,4.88,5.84,7.68,8.64,10.32,11.2,13.04,13.84,15.52,16.4,17.84,18.64,20.4,21.12,23.04,23.84,25.52,26.32,27.76,28.48,30.56,31.36,32.96,33.68,35.28,36.16,37.68,38.48,40,40.96,42.56,43.36,44.88,45.6,47.04,47.92,49.52,50.75],
'd2':[0,1.36,3.04,5.28,6.32,8.88,9.92,11.76,12.88,14.64,15.68,17.68,18.72,20.8,21.84,23.84,24.88,26.96,28.08,30.08,31.12,33.04,34,36,37.12,39.04,40.08,41.84,42.8,45.04,46.24,47.84,48.88,50.96,52,53.52,54.4,55.92,56.88,58.88,59.79],
'd3':[0,1.36,2.88,5.28,6.16,7.84,8.56,10.32,11.28,13.68,14.56,16.48,17.36,19.2,20.24,22.16,23.12,24.64,25.68,27.36,28.16,30,30.88,32.72,33.76,35.44,36.16,38.4,39.12,40.8,41.6,43.12,43.84,45.44,46.16,47.52,48.24,50,50.8,52.08,52.8,53.92,55.52,56.8,57.76,58.88,60.08,61.12,62.4,63.44,64.88,65.92,67.52,68.88,70.64,71.6,72.8,73.68,74.96,76,77.44,78.64,80.35]}
W={'d1':A,'d2':B,'d3':C}
def takes(d):
    """Splits every Mandarin turn at its silences: {word: [(start, end, pitches)]}"""
    subprocess.run(f"ffmpeg -v error -y -i raw/{d}.mp3 -ac 1 -ar 44100 raw/{d}.wav",shell=True,check=True)
    s=parselmouth.Sound(f'raw/{d}.wav');x=s.values[0];H=441
    rms=np.sqrt(np.array([(x[i:i+H]**2).mean() for i in range(0,len(x)-H,H)]))
    p=s.to_pitch(.01,75,350);pt=p.xs();pf=p.selected_array['frequency'];out={}
    for i,w in enumerate(W[d]):
        a,b=int(T[d][2*i]*100),int(T[d][2*i+1]*100);l=rms[a:b]>0.04*rms[a:b].max();j=0;segs=[]
        gap=60 if w.startswith('p_') else 14
        while j<len(l):
            if l[j]:
                k=j
                while k<len(l) and l[k:k+gap].any(): k+=1
                if k-j>10: segs.append(((a+j)/100,(a+k)/100))
                j=k
            j+=1
        out[w]=[(u,v,[y for t,y in zip(pt,pf) if u<=t<=v and y>0]) for u,v in segs]
    return out
if __name__=='__main__':
    for d in W:
        for w,ts in takes(d).items():
            for n,(u,v,f) in enumerate(ts):
                k=np.linspace(0,len(f)-1,min(11,len(f))).astype(int)
                print(f"{w:19}{n} {u:6.2f} {v-u:.2f}",' '.join(f"{f[m]:.0f}" for m in k))
