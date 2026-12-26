# Cuts the third batch on its real silences and lines the pieces up with the script.
import sys,os;sys.path.insert(0,'tools')
from third import W
TRIPLE='deng qi ba ji zhu tang_soup bing che'.split()
exec(open('tools/cut.py').read().split("z=load('zh')")[0])
def pieces(x,gap,thr):
    H=441;r=np.sqrt(np.array([(x[i:i+H]**2).mean() for i in range(0,len(x)-H,H)]));l=r>thr;out=[];j=0
    while j<len(l):
        if l[j]:
            k=j
            while k<len(l) and l[k:k+gap].any(): k+=1
            if k-j>=7: out.append((j,k))
            j=k
        j+=1
    return out
def plan(d): return [(w,(3 if w in TRIPLE else 1 if w.startswith('p_') else 2)) for w in W[d]]
def align(d):
    x=load(d);want=sum(n+1 for _,n in plan(d))
    for thr in (.006,.004,.008,.01,.013,.003):
        for gap in range(10,40):
            p=pieces(x,gap,thr)
            if len(p)==want: return x,p,gap,thr
    raise SystemExit(f'{d}: no split gives {want}; '+str([len(pieces(x,g,.006)) for g in range(8,40,2)]))
if __name__=='__main__':
    for d in W:
        x,p,g,t=align(d);i=0;print(d,len(p),'pieces, gap',g,'level',t)
        s=parselmouth.Sound(f'raw/{d}.wav').to_pitch(.01,75,400);pt=s.xs();pf=s.selected_array['frequency']
        for w,n in plan(d):
            row=[]
            for q in range(n+1):
                a,b=p[i+q];f=[y for t_,y in zip(pt,pf) if a/100<=t_<=b/100 and y>0]
                row.append(f"{(b-a)/100:.2f}s/{np.median(f) if f else 0:.0f}")
            print(' ',f"{w:20}",'  '.join(row));i+=n+1
    for d in W:
        x,p,g,t=align(d);i=0
        cut=lambda q:x[int(p[q][0]*441):int((p[q][1]+1)*441)]
        for w,n in plan(d):
            save(cut(i+(1 if n==3 else 0)),f'clips/zh/{w}',True);save(cut(i+n),f'clips/en/{w}');i+=n+1
