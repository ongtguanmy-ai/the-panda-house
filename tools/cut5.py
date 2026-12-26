# Cuts the riddles. Each listed boundary is moved to the quietest moment near it.
exec(open('tools/cut.py').read().split("z=load('zh')")[0])
N="zh/zhenbang riddletime whatami sticker r_pingguo chartfull r_mama r_shui r_niunai r_qiu r_mao r_yu r_tuzi r_shu r_xiangjiao r_jidan r_daxiang r_changjinglu r_liulian r_xiayu r_yachi r_yueliang r_xiezi r_feiji".split()
T=[0,.96,2.4,3.68,5.12,8.32,11.44,14.88,18.24,21.76,25.44,28.4,31.52,34.64,37.76,40.4,42.96,46.4,50.32,53.6,56.32,59.12,62.48,65.12,68.12]
assert len(N)+1==len(T)
x=load('r1');H=441;r=np.array([(x[i:i+H]**2).mean() for i in range(0,len(x)-H,H)])
def quiet(t):
    if t in (0,T[-1]): return int(t*SR)
    a=int(t*100);best=min(range(max(0,a-40),min(len(r)-12,a+45)),key=lambda k:r[k:k+12].sum()+abs(k-a)*1e-9);return (best+6)*H
B=[quiet(t) for t in T]
s=parselmouth.Sound('raw/r1.wav').to_pitch(.01,75,400)
for i,w in enumerate(N):
    c=x[B[i]:B[i+1]];f=[v for t,v in zip(s.xs(),s.selected_array['frequency']) if B[i]/SR<=t<B[i+1]/SR and v>0]
    e=np.sqrt(max(r[B[i]//H-3:B[i]//H+3].mean(),0)) if i else 0
    print(f"{w:15} {len(c)/SR:.2f}s pitch {np.median(f):.0f} edge {e:.4f}")
    if w.startswith('zh/'): save(c,'clips/'+w,True);print('   ',[round(v) for v in f[::6]])
    else: save(c,f'clips/en/{w}')
