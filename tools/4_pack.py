"""Joins pieces into parts, simplifies them and writes models/body-<sex>-<detail>.bin.
Needs: pip install numpy scipy meshoptimizer. Use: python3 4_pack.py f hd (also lite, and m)."""
import pickle,re,sys,json,struct,numpy as np,meshoptimizer as mo
from parts import *
from scipy.spatial import cKDTree
sx,det=sys.argv[1],sys.argv[2]; S=sx.upper(); Q={'hd':.78,'lite':.3}[det]
w=pickle.load(open(f'raw/w_{sx}.pkl','rb')); R=w['R']; D=pickle.load(open(f'raw/{sx}.pkl','rb'))
TW=(R.get('Thoracic aorta') is not None)
DROPV=r"(?i)sagittal sinus|aort|vena cava|brachioceph|coronar|cardiac|interventric|left ventricle|renal artery|renal vein|intrarenal|hepatic|splenic|mesenteric|colic|common carotid|vein of (left|right) (vent|atri)|septal branch|marginal|papillary|pulmon|leaflet|portal|\bconus|atri(al|um)|nodal branch|pancreat|sigmoid (art|vein)|common iliac v|uterine|penis|scrot|vaginal"
stem=r'(?i)medulla|pons|pontine|midbrain|mesenceph|tegment|colliculus|nigra|red_nucleus|periaqueduct|myelenceph|olive|olivary|rhomb|metenceph|brainstem|brain_stem|raphe|vestibular|cochlear_n|trigeminal|facial_n|reticular'
def hpath(k,d): return '/'.join(d['path'])+'/'+k
def pick(pid):
    L,za,ha,*_=P[pid]; out=[]
    for k,d in R.items():
        for r in za:
            if r[0]=='@':
                ok={'@n':d['c']=='n','@a':d['c']=='a' and not re.search(DROPV,k),'@v':d['c']=='v' and not re.search(DROPV,k),'@ln':d['path'][0][0]=='6' and 'node' in k.lower()}.get(r,False)
                if sx=='f' and r in('@a','@v','@n') and re.search('(?i)testic|cremast|deferent|pudend.*branch',k): ok=False
            else: ok=re.match(r,k)
            if ok: out.append((k,d['v'],d['t'])); break
    for k,d in D.items():
        q=hpath(k,d)
        for r in ha:
            if r[0]=='@':
                br='Allen_brain' in q; c=bool(re.search('(?i)cerebell|vermis|flocc|dentate_nucleus_of|crus_i',k)); s=bool(re.search(stem,k)) and not c
                ok=br and {'@cbl':c,'@stem':s,'@brain':not c and not s}[r]
            else: ok=re.search(r,q) if '/' in r or r[0]!='_' else re.search(r,q)
            if ok: out.append((k,d['v'],d['t'])); break
    return out
lin=lambda h:np.where((c:=np.array([int(h[i:i+2],16) for i in(1,3,5)])/255)<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def norms(v,t):
    n=np.zeros_like(v); f=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for i in range(3): n[:,0]+=np.bincount(t[:,i],f[:,0],len(v)); n[:,1]+=np.bincount(t[:,i],f[:,1],len(v)); n[:,2]+=np.bincount(t[:,i],f[:,2],len(v))
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def simp(v,t,tri):
    v=v.astype(np.float32); u,inv=np.unique(np.round(v,6),axis=0,return_inverse=True); t=inv.reshape(-1)[t]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; v=u.astype(np.float32)
    if len(t)>tri:
        o=np.zeros(len(t)*3,np.uint32); e=np.zeros(1,np.float32); n=mo.simplify(o,t.reshape(-1).astype(np.uint32),v,target_index_count=int(tri)*3,target_error=.6,result_error=e); t=o[:n].reshape(-1,3).astype(np.int64)
    m=np.unique(t); r=np.zeros(len(v),np.int64); r[m]=np.arange(len(m)); return v[m],r[t]
def cap(v,t):   # close every opening with a rounded patch
    v=v.astype(np.float64); u,inv=np.unique(np.round(v,5),axis=0,return_inverse=True); t=inv.reshape(-1)[t]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; v=u; e=np.vstack([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); S_={tuple(x) for x in e}; nx={b:a for a,b in e if (b,a) not in S_}; mid=v.mean(0); V=[v]; T=[t]; n0=len(v)
    while nx:
        a=next(iter(nx)); L=[a]; b=nx.pop(a)
        while b!=a and b in nx: L.append(b); b=nx.pop(b)
        if len(L)<3: continue
        P_=v[L]; c=P_.mean(0); n=sum(np.cross(P_[i]-c,P_[(i+1)%len(L)]-c) for i in range(len(L))); n/=np.linalg.norm(n)+1e-12; r=np.linalg.norm(P_-c,axis=1).mean(); n=n if n@(c-mid)>0 else -n; prev=np.array(L); print('closed an opening, radius mm',round(r*1000,1),'points',len(L))
        for k in (.85,.68,.5,.3,.12):
            Q_=c+(P_-c)*k+n*r*.22*(1-k*k); V.append(Q_); cur=np.arange(n0,n0+len(L)); n0+=len(L)
            for i in range(len(L)): j=(i+1)%len(L); T.append(np.array([[prev[i],prev[j],cur[i]],[prev[j],cur[j],cur[i]]]))
            prev=cur
        V.append((c+n*r*.22)[None]); T.append(np.array([[prev[i],prev[(i+1)%len(L)],n0] for i in range(len(L))])); n0+=1
    return np.vstack(V).astype(np.float32),np.vstack(T)
def eso():
    a=D[f'VH_{S}_'+('trachea' if f'VH_{S}_trachea' in D else 'x')]['v'] if f'VH_{S}_trachea' in D else np.vstack([d['v'] for k,d in D.items() if 'trachea' in k])
    st=R['Stomach']['v']; hi=st[st[:,1]>st[:,1].max()-.05]; card=hi[np.argsort(hi[:,0])[:12]].mean(0); vb=lambda n:D[f'VH_{S}_{n}']['v']; fr=lambda q:[(q[:,0].min()+q[:,0].max())/2,q[:,1].mean(),q[:,2].max()]
    pts=[np.array(fr(vb('cervical_vertebra_4')))+[0,0,.009]]+[np.array(fr(vb(f'cervical_vertebra_{i}')))+[0,0,.008] for i in(5,6,7)]+[np.array(fr(vb(f'thoracic_vertebra_{i}')))+[.004,0,.009] for i in(1,3,5,7)]+[np.array(fr(vb('thoracic_vertebra_9')))+[.012,0,.016],card*.6+.4*(np.array(fr(vb('thoracic_vertebra_10')))+[.02,0,.03]),card+[.004,-.004,0]]
    from scipy.interpolate import CubicSpline
    p=np.array(pts); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; c=CubicSpline(s,p); u=np.linspace(0,s[-1],90); q=c(u); g=c(u,1); g/=np.linalg.norm(g,axis=1,keepdims=True); K=18; v=[];
    for i in range(90):
        x=np.cross(g[i],[0,0,1]);x/=np.linalg.norm(x);y=np.cross(x,g[i])
        for j in range(K): a=2*np.pi*j/K; v.append(q[i]+x*np.cos(a)*.0098+y*np.sin(a)*.0062)
    t=[]
    for i in range(89):
        for j in range(K): a,b=i*K+j,i*K+(j+1)%K; t+=[[a,b,a+K],[b,b+K,a+K]]
    return [('Esophagus',np.array(v,np.float32),np.array(t))]
used=set(); got={}
ids=[i for i in ORDER+[k for k in P if k not in ORDER] if not(sx=='m' and i in FEM) and not(sx=='f' and i in MAL)]
for i in ids:
    g=eso() if i=='esophagus' else [x for x in pick(i) if (x[0],i in()) and x[0] not in used]
    if i=='breasts': g=[x for x in g if 'VH_F' in x[0]]
    if i=='heart': g=[x for x in g if 'Drummond' not in x[0] and 'aorta' not in x[0]]
    used|={x[0] for x in g}
    if i in('cerebrum','cerebellum','brainstem'):
        if 'BC' not in globals(): A_=np.vstack([d['v'] for q_,d in D.items() if 'Allen_brain' in str(d['path'])]); BC=(A_.min(0)+A_.max(0))/2
        f_=.955 if sx=='f' else .985; g=[(a_,(b_-BC)*f_+BC,c_) for a_,b_,c_ in g]
    if i=='stomach': g=[(k_,*cap(v_,t_)) for k_,v_,t_ in g]
    got[i]=g
    if not g: print('EMPTY',i)
left=[k for k in R if k not in used and R[k]['c'] in 'bm']; pass
lx={}
for k,d in D.items():
    if k not in used: lx.setdefault('/'.join(d['path'][1:3]),[]).append(k)
if det=='hd': pass
nodes=[]; VB=[]; IB=[]; nv=ni=0; rng=np.random.default_rng(4)
LO,HI=np.array([-.56,-.95,-.26]),np.array([.56,.95,.26])
for i in P:
    if i not in got or not got[i]: continue
    L,_,_,col,kt,kind=P[i]; g=got[i]; tot=sum(len(t) for _,_,t in g); base=lin(col); sides={}
    q=Q if kind not in('skin',) else (1 if det=='hd' else .45)
    for k,v,t in g:
        c=v.mean(0)[0]; e=''
        if re.search(r'\.l$|_L(_|$)|(^|_)left_',k) : e='L'
        elif re.search(r'\.r$|_R(_|$)|(^|_)right_',k): e='R'
        if i in('heart','aorta','cava','pulmonary','arteries','veins','nerves','cerebrum','cerebellum','brainstem','skull','teeth','liver','gallbladder','colon','nose','larynx','trachea','mabs','eyes','jaw','palate','tongue','diaphragm','nodes','prostate','spinalcord','breasts') and not(i in('eyes','breasts','mabs')): e=''
        if i in('lungs','bronchi','eyes','kidneys','ureters','breasts','tubes','ovaries','mabs','testes') and not e: e='L' if c>0 else 'R'
        sides.setdefault(e,[]).append((k,v,t))
    for e,gs in sides.items():
        # each piece keeps a share between its size and its original detail
        ar=np.array([np.linalg.norm(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),axis=1).sum() for _,v,t in gs]); n0=np.array([len(t) for *_,t in gs],float); sh=np.sqrt(ar*n0); bud=kt*1000*q*n0.sum()/tot if len(sides)>1 else kt*1000*q; tr=np.maximum(sh/sh.sum()*bud,24)
        V,T,N,C,F=[],[],[],[],[]; o=0
        for (k,v,t),n in zip(gs,tr):
            v2,t2=simp(v,t,n)
            if len(t2)==0: continue
            nn=norms(v2,t2); z0=np.linalg.norm(nn,axis=1)<.5; nn[z0]=np.array([0,0,1.])
            # orient outward
            if ((v2-v2.mean(0))*nn).sum()<0 and kind!='vessel': t2=t2[:,::-1]; nn=-nn
            c=np.tile(base,(len(v2),1)); f=np.zeros(len(v2)); fs=np.zeros(len(v2))
            # hollows darker: compare each point with its neighbours
            ed=np.vstack([t2[:,[0,1]],t2[:,[1,2]],t2[:,[2,0]]]); mean=np.stack([np.bincount(ed[:,0],v2[ed[:,1],a],len(v2)) for a in range(3)],1)/np.maximum(np.bincount(ed[:,0],minlength=len(v2)),1)[:,None]; h=((mean-v2)*nn).sum(1); el=np.linalg.norm(v2[ed[:,0]]-v2[ed[:,1]],axis=1).mean()+1e-9; h=np.clip(h/el,-.5,.5)
            sc=np.bincount(ed[:,0],h[ed[:,1]],len(v2))/np.maximum(np.bincount(ed[:,0],minlength=len(v2)),1); sc=np.bincount(ed[:,0],sc[ed[:,1]],len(v2))/np.maximum(np.bincount(ed[:,0],minlength=len(v2)),1); amt={'brain':2.6,'bone':1.1,'muscle':.8,'organ':.8,'wet':.8,'heart':.9,'lung':1,'skin':.5}.get(kind,.5); c=c*np.clip(1-amt*sc,.45,1.25)[:,None]
            if kind=='muscle':
                c=c*(1+rng.uniform(-.14,.14)); x=v2-v2.mean(0); _,sv,vt=np.linalg.svd(x[::max(1,len(x)//4000)],full_matrices=False); a=x@vt[0]; b=x@vt[1]; f=b; r=(a-a.min())/(np.ptp(a)+1e-9); el2=sv[0]/(sv[1]+1e-9)
                tend=lin('#dccdb6'); lo=re.search('Epicranial|Iliotibial|Calcaneal tend|Plantar apon|Palmar apon|Tendon of|Linea alba',k); z=np.minimum(r,1-r)
                if lo: wgt=np.full(len(v2),.92)
                elif k.startswith('Diaphragm'): rr=np.hypot(x[:,0]/np.ptp(x[:,0]),x[:,2]/np.ptp(x[:,2])); wgt=np.clip((.2-rr)/.06,0,1)*.8*(x[:,1]>0)
                elif el2>2.2:
                    # thin ends are tendon
                    bins=np.clip((r*24).astype(int),0,23); wd=np.array([np.percentile(np.hypot(x[bins==j]@vt[1]-np.median(x[bins==j]@vt[1]),x[bins==j]@vt[2]-np.median(x[bins==j]@vt[2])),80) if (bins==j).sum()>3 else np.nan for j in range(24)]); wd=np.where(np.isnan(wd),np.nanmedian(wd),wd); wd=np.convolve(np.pad(wd,1,mode='edge'),[.25,.5,.25],'valid'); g_=np.interp(r*24-.5,np.arange(24),wd)/wd.max(); wgt=np.nan_to_num(np.clip((.42-g_)/.2,0,1)*.85)
                else: wgt=np.clip((.05-z)/.05,0,1)*.6
                if not lo and wgt.mean()>.42: wgt=np.clip((.06-z)/.06,0,1)*.8
                if re.match('Rectus abdominis',k):
                    y=v2[:,1]; s_=(y-y.min())/np.ptp(y)
                    for y0 in(.44,.62,.8): wgt=np.maximum(wgt,np.clip(1-np.abs(s_-y0)/.012,0,1)*.7)
                c=c*(1-wgt[:,None])+tend*wgt[:,None]; fs=.25+.75*(1-wgt)
            if i=='eyes':
                c[:]=lin('#a23b33') if 'rectus' in k or 'oblique' in k else lin('#3b5f6b') if 'iris' in k else lin('#0a0a0a') if 'pupil' in k else c
                if 'cornea' in k or 'lens' in k: continue
            if i=='heart': c=c/base*(lin('#c8a24f') if 0 else lin('#d2342e') if re.search('artery|branch',k) else lin('#4462b8') if re.search('vein|sinus',k) else lin('#8f2d28') if 'atrium' in k else base)
            if i=='gallbladder' and 'duct' in k: c=c/base*lin('#87a55a')
            if i=='pulmonary': c=c/base*(lin('#4a5fb0') if re.search('artery|trunk',k) else lin('#c0403a'))
            if i=='breasts': c=c/base*(lin('#e5c78f') if 'fat' in k else lin('#d97f7a'))
            if i=='ribs' and 'cartilage' in k: c=c/base*lin('#b9cfd2')
            if i=='larynx' and 'muscle' in k: c=c/base*lin(M)
            if i=='kidneys' and 'hilum' in k: c=c/base*lin('#c98a5a')
            V.append(v2);T.append(t2+o);N.append(nn);C.append(c);F.append(np.stack([f,fs],1)); o+=len(v2)
        if not V: continue
        V,T,N,C,F=[np.vstack(a) for a in(V,T,N,C,F)]
        # reorder for the graphics card, then pack to 16 bytes a point
        ix=T.reshape(-1).astype(np.uint32); o1=np.zeros_like(ix); mo.optimize_vertex_cache(o1,ix,len(ix),len(V))
        rem=np.full(len(V),-1,np.int64); u,first=np.unique(o1,return_index=True); od=u[np.argsort(first)]; rem[od]=np.arange(len(od)); o1=rem[o1].astype(np.uint32); V,N,C,F=V[od],N[od],C[od],F[od]
        a=np.zeros((len(V),16),np.uint8); lo,hi=V.min(0),V.max(0); sz=float((hi-lo).max())+1e-9; p=np.round((V-lo)/sz*65535).astype('<u2'); fv=np.round(np.clip(F[:,0]+.3,0,.6)/.6*65535).astype('<u2'); a[:,:6]=p.view(np.uint8).reshape(-1,6); a[:,6:8]=fv.view(np.uint8).reshape(-1,2); a[:,8:11]=np.round(N*127).astype(np.int8).view(np.uint8); a[:,12:15]=np.clip(np.round(np.sqrt(np.clip(C,0,1))*255),0,255); a[:,15]=np.clip(F[:,1]*255,0,255)
        vb=bytes(mo.encode_vertex_buffer(a,len(a),16)); ib=bytes(mo.encode_index_buffer(o1,len(o1),len(a)))
        nodes.append(dict(id=i,s=e,l=L,k=kind,lo=[round(float(x),5) for x in lo],sz=round(sz,6),hi=[round(float(x),5) for x in hi],nv=len(a),ni=len(o1),vo=nv,vl=len(vb),io=ni,il=len(ib))); VB.append(vb); IB.append(ib); nv+=len(vb); ni+=len(ib)
hd=json.dumps(dict(sex=sx,nodes=nodes,vb=nv,ib=ni)).encode(); hd+=b' '*((-len(hd))%4)
open(f'../models/body-{sx}-{det}.bin','wb').write(struct.pack('<4sI',b'BODY',len(hd))+hd+b''.join(VB)+b''.join(IB))
print(sx,det,'parts',len({n['id'] for n in nodes}),'tris',sum(n['ni'] for n in nodes)//3,'verts',sum(n['nv'] for n in nodes),'MB',(nv+ni)/1e6)
