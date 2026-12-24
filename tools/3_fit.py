# Use: python3 3_fit.py f, then m
"""Fit the Z-Anatomy skeleton, muscles, vessels and nerves into the male and female Human Reference Atlas bodies."""
import pickle,sys,re,numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
sx=sys.argv[1]; S=sx.upper()
Z=pickle.load(open('raw/z.pkl','rb')); D=pickle.load(open(f'raw/{sx}.pkl','rb'))
yup=lambda v:np.c_[v[:,0],v[:,2],-v[:,1]].astype(np.float64)
for d in Z.values(): d['v']=yup(d['v'])
H=lambda k:D[k.replace('X_',f'VH_{S}_')]['v'].astype(np.float64)
nm=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mir=np.array([-1,1,1.])
skin=H('X_skin'); st=D[f'VH_{S}_skin']['t']
fn=np.cross(skin[st[:,1]]-skin[st[:,0]],skin[st[:,2]]-skin[st[:,0]]); sn=np.zeros_like(skin)
for i in range(3): np.add.at(sn,st[:,i],fn)
sn/=np.linalg.norm(sn,axis=1,keepdims=True)+1e-12
if (sn*(skin-skin.mean(0))).sum(1).mean()<0: sn=-sn
Tsk=cKDTree(skin)
# ---- joints
def ends(f,t):   # hip centre, knee centre, ankle centre
    top=f[f[:,1]>f[:,1].max()-.045]; s=np.sign(f[:,0].mean()); h=top[np.abs(top[:,0])<np.quantile(np.abs(top[:,0]),.6)] if 0 else None
    med=f[f[:,1]>f[:,1].max()-.09]; q=med[np.argsort(np.abs(med[:,0]))[:max(20,len(med)//12)]]; c=q.mean(0)+[s*.019,0,0]
    lo=f[f[:,1]<f[:,1].min()+.035]; k=(lo.min(0)+lo.max(0))/2; k[1]=(f[:,1].min()+t[:,1].max())/2+.012
    b=t[t[:,1]<t[:,1].min()+.02]; a=(b.min(0)+b.max(0))/2; return c,k,a
def zc(p,r=.012):  # centre of the skin through a picked x,y
    for q in (r,2*r):
        m=np.hypot(skin[:,0]-p[0],skin[:,1]-p[1])<q
        if m.sum()>3 and np.ptp(skin[m,2])>.004: return np.array([p[0],p[1],(skin[m,2].min()+skin[m,2].max())/2])
    raise SystemExit(('no skin at',p))
P=dict(m=dict(sh=(.19,.548),el=(.272,.302),wr=(.388,.128),tips=[(.500,.074),(.512,-.010),(.485,-.043),(.447,-.050),(.413,-.028)],mcp=[(.449,.090),(.458,.038),(.442,.030),(.425,.027),(.408,.034)],cmc=(.407,.106)),
       f=dict(sh=(.172,.535),el=(.229,.303),wr=(.347,.122),tips=[(.449,.070),(.467,-.009),(.440,-.043),(.412,-.057),(.381,-.037)],mcp=[(.406,.088),(.414,.042),(.398,.031),(.382,.026),(.366,.031)],cmc=(.367,.102)))[sx]
def tj(side):
    s=1 if side=='L' else -1; g=lambda p:zc((s*p[0]-(.0115 if sx=='f' and s<0 else 0),p[1])); J={}
    J['sh']=g(P['sh']); J['sh'][2]=g((.21 if sx=='m' else .19,P['sh'][1]-.06))[2]; J['el']=g(P['el']); J['wr']=g(P['wr']); J['tip']=[g(p) for p in P['tips']]; J['mcp']=[g(p) for p in P['mcp']]; J['cmc']=g(P['cmc'])
    J['hip'],J['kn'],J['an']=ends(H('X_femur_'+side),H('X_tibia_'+side)); return J
def zj(e):
    b=lambda n:Z[f'{n}.{e}']['v']; J={}; h=b('Humerus'); q=h[h[:,1]>h[:,1].max()-.04]; q=q[np.abs(q[:,0])<np.median(np.abs(q[:,0]))+.004]; J['sh']=(q.min(0)+q.max(0))/2
    lo=h[h[:,1]<h[:,1].min()+.025]; J['el']=(lo.min(0)+lo.max(0))/2; r,u=b('Radius'),b('Ulna'); w=np.vstack([r[r[:,1]<r[:,1].min()+.015],u[u[:,1]<u[:,1].min()+.02]]); J['wr']=(w.min(0)+w.max(0))/2-[0,.006,0]
    F=['first','second','third','fourth','fifth']; J['tip']=[]; J['mcp']=[]
    for f in F:
        d=b(f'Distal phalanx of {f} finger of hand'); p=b(f'Proximal phalanx of {f} finger of hand'); c=d.mean(0); dr=nm(c-p.mean(0)); J['tip'].append(c+dr*((d-c)@dr).max()+dr*.004); c2=p.mean(0); J['mcp'].append(c2+dr*((p-c2)@dr).min())
    m=b('First metacarpal bone'); dr=nm(J['mcp'][0]-m.mean(0)); J['cmc']=m.mean(0)+dr*((m-m.mean(0))@dr).min()
    J['hip'],J['kn'],J['an']=ends(b('Femur'),b('Tibia')); return J
ZJ={'L':zj('l'),'R':zj('r')}; TJ={'L':tj('L'),'R':tj('R')}
def foot(v,s):   # heel, ball (front centre), up
    y0=v[:,1].min(); q=v[v[:,1]<y0+.05]; c=q.mean(0); u=np.linalg.svd((q-c)[:,[0,2]],full_matrices=False)[2][0]; u=np.array([u[0],0,u[1]]); u*=np.sign(u[2]); a=(q-c)@u
    r=np.cross([0,1,0],u); w=(q-c)@r; mid=(w.min()+w.max())/2; return c+u*a.min()+r*mid,c+u*a.max()+r*mid,w.max()-w.min(),y0
for e,s in(('L',1),('R',-1)):
    fb=np.vstack([d['v'] for k,d in Z.items() if d['path'][0][0]=='1' and k.endswith('.'+e.lower()) and ('of foot' in k or re.match('Calcan|Talus|Cuboid|Navicular|.*cuneiform|.*metatarsal',k))])
    ZJ[e]['foot']=foot(fb,s); m=(skin[:,0]*s>0)&(skin[:,1]<skin[:,1].min()+.10); TJ[e]['foot']=foot(skin[m],s)
# ---- limb transforms
def arc(a,b):
    a,b=nm(a),nm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def seg(a,b,A,B,k,pre=np.eye(3)):  # maps axis a-b onto A-B, scale k across
    d=nm(b-a); R=arc(pre@d,B-A)@pre; L=np.linalg.norm(B-A)/np.linalg.norm(b-a); Sc=k*np.eye(3)+(L-k)*np.outer(d,d); M=R@Sc; return M,A-M@a,R
k0=1.0 if sx=='m' else .92
HH=lambda q:q[:,1].max()-q[:,1].min()
# ---- torso and head landmarks for the smooth warp
src,dst=[],[]
def pair(a,b): src.append(np.asarray(a,float)); dst.append(np.asarray(b,float))
box=lambda v:(v.min(0)+v.max(0))/2
Vn=['Atlas (C1)','Axis (C2)']+[f'Vertebra C{i}' for i in range(3,8)]+[f'Vertebra T{i}' for i in range(1,13)]+[f'Vertebra L{i}' for i in range(1,6)]
Vt=[f'X_cervical_vertebra_{i}' for i in range(1,8)]+[f'X_thoracic_vertebra_{i}' for i in range(1,13)]+[f'X_lumbar_vertebra_{i}' for i in range(1,6)]
for a,b in zip(Vn,Vt):
    v,w=Z[a]['v'],H(b); fr=lambda q:np.array([np.median(q[:,0]),np.median(q[q[:,2]>q[:,2].max()-.012,1]),q[:,2].max()-.01]); bk=lambda q:q[q[:,2]<q[:,2].min()+.006].mean(0)
    pair(fr(v),fr(w)); pair(bk(v),bk(w))
sac=lambda q:[q[q[:,1]>q[:,1].max()-.012].mean(0),q[q[:,1]<q[:,1].min()+.012].mean(0)]
for a,b in zip(sac(Z['Sacrum']['v']),sac(H('X_sacrum'))): pair(a,b)
def hip(v,s):
    r=[]
    for f in (lambda q:q[:,1],lambda q:-q[:,1],lambda q:q[:,0]*s,lambda q:-q[:,0]*s-.3*q[:,1],lambda q:q[:,2]+.6*q[:,1],lambda q:-q[:,2]+.4*q[:,1]): x=f(v); r.append(v[x>x.max()-.004].mean(0))
    return r
for e,s in(('l',1),('r',-1)):
    E=e.upper(); t=np.vstack([H(k.replace(f'VH_{S}_','X_')) for k in D if re.search(r'(ilium|ischium|pubis)_(compact|spongy)_bone_?'+E,k) or (sx=='f' and re.search(rf'(ilium|ischium|pubis).*_{E}$',k))]); 
    if e=='l': print('hip',t.min(0),t.max(0))
    for i,(a,b) in enumerate(zip(hip(Z['Hip bone.'+e]['v'],s),hip(t,s))):
        if sx=='m' or i in(0,2,4): pair(a,b)
# lungs: same relative height, same direction
def lung(L,s):
    r=[]; y0,y1=L[:,1].min(),L[:,1].max()
    for f in (.12,.3,.5,.7,.86):
        q=L[np.abs(L[:,1]-(y0+f*(y1-y0)))<.012]
        for g in (q[:,0]*s,q[:,2],-q[:,2]): r.append(q[g>g.max()-.004].mean(0))
    r.append(L[L[:,1]>y1-.006].mean(0)); return r
for e,n,s in(('L','left',1),('R','right',-1)):
    a=np.vstack([Z[k]['v'] for k in Z if re.match(rf'(Superior|Middle|Inferior) lobe of {n} lung',k)]); HT=np.vstack([d['v'] for k,d in D.items() if any('cardiac_chamber' in q for q in d['path'])]); b=np.vstack([d['v'] for k,d in D.items() if any(q.endswith('_lungs') for q in d['path']) and d['v'][:,0].mean()*s>0]).astype(float)
    if e=='L': print('lung',a.min(0),a.max(0),b.min(0),b.max(0))
    if e=='L': b=np.vstack([b,HT[HT[:,0]>.02]])
    for p,q in zip(lung(a,s),lung(b,s)): pair(p,q)
stz=np.vstack([Z[k]['v'] for k in('Body of sternum','Manubrium of sternum')])
if sx=='f':
    stt=np.vstack([H('X_sternum'),H('X_manubrium')]); fz=lambda q:[q[q[:,1]>q[:,1].max()-.01].mean(0),q[np.abs(q[:,1]-q[:,1].mean())<.02].mean(0),q[q[:,1]<q[:,1].min()+.01].mean(0)]
    for a,b in zip(fz(stz),fz(stt)): pair(a,b)
# head: eyes, brain box, larynx, teeth, skull just under the scalp
for e in 'lr': pair(box(Z['Sclera.'+e]['v']),box(H('X_sclera_'+e.upper())))
pair(box(Z['Thyroid cartilage']['v']),box(H('X_thyroid_cartilage')))
tz=lambda w:np.vstack([Z[k]['v'] for k in Z if re.match(w+r'.*(incisor|canine|molar)',k)])
for a,b in(('Upper','upper'),('Lower','lower')):
    u,v=tz(a),H(f'X_set_of_{b}_jaw_teeth'); pair([0,box(u)[1],u[:,2].max()],[box(v)[0],box(v)[1],v[:,2].max()-.004])
    for s in(1,-1): q=u[u[:,0]*s>0.018]; w=v[v[:,0]*s>.02]; pair(q.mean(0),[s*np.abs(w[:,0]).mean(),w[:,1].mean(),w[:,2].mean()])
sk=np.vstack([Z[k]['v'] for k in Z if re.match('(Frontal|Occipital|Parietal|Temporal) bone',k)])
def head(q,ey,t):
    r=[]; c=np.array([0,ey[1]+.045,ey[2]-.085]); 
    for d in ([0,1,0],[0,.7,.7],[0,.25,1],[0,.7,-.7],[0,.1,-1],[0,-.35,-.95],[1,0,0],[-1,0,0],[.7,.7,0],[-.7,.7,0],[.7,0,.7],[-.7,0,.7],[.7,0,-.7],[-.7,0,-.7]):
        d=nm(np.array(d,float)); w=q-c; a=w@d; o=np.linalg.norm(w-a[:,None]*d,axis=1); m=(o<.02)&(a>.03); r.append(c+d*(np.quantile(a[m],.95)-t))
    return r
ez=(ZJ['L'],box(np.vstack([Z['Sclera.l']['v'],Z['Sclera.r']['v']])))[1]; et=box(np.vstack([H('X_sclera_L'),H('X_sclera_R')])); hs=skin[skin[:,1]>et[1]-.12]
for a,b in zip(head(sk,ez,0),head(hs,et,.0065)): pair(a,b)
jaw=Z['Mandible']['v']; chin=jaw[jaw[:,2]>jaw[:,2].max()-.006]; chin=chin[chin[:,1]<np.median(chin[:,1])].mean(0)
nT=len(src)
# ---- weights and limb pose
SEG={}
for e in 'LR':
    a,b=ZJ[e],TJ[e]; kA=k0*.97; g={}
    g['ua']=seg(a['sh'],a['el'],b['sh'],b['el'],kA); g['fa']=seg(a['el'],a['wr'],b['el'],b['wr'],kA)
    hz=np.stack([a['mcp'][i] for i in(1,2,3,4)]).mean(0); ht=np.stack([b['mcp'][i] for i in(1,2,3,4)]).mean(0)
    def frame(o,p,l,r): x=nm(p-o); n=nm(np.cross(x,r-l)); return np.stack([x,np.cross(n,x),n],1)
    R=frame(b['wr'],ht,b['mcp'][1],b['mcp'][4])@frame(a['wr'],hz,a['mcp'][1],a['mcp'][4]).T; kh=np.linalg.norm(b['mcp'][1]-b['mcp'][4])/np.linalg.norm(a['mcp'][1]-a['mcp'][4]); x=nm(hz-a['wr']); L=np.linalg.norm(ht-b['wr'])/np.linalg.norm(hz-a['wr']); print(e,'hand scale',kh,L)
    kh=np.clip(kh,.8,1.05); M=R@(kh*np.eye(3)+(L-kh)*np.outer(x,x)); g['ha']=(M,b['wr']-M@a['wr'],R)
    for i in range(5): g[f'f{i}']=seg(a['mcp'][i],a['tip'][i],b['mcp'][i],b['tip'][i],kh*.95,R)
    g['th']=seg(a['cmc'],a['mcp'][0],b['cmc'],b['mcp'][0],kh*.95,R)
    kL=k0; g['tg']=seg(a['hip'],a['kn'],b['hip'],b['kn'],kL); g['sk']=seg(a['kn'],a['an'],b['kn'],b['an'],kL)
    (h0,t0,w0,y0),(h1,t1,w1,y1)=a['foot'],b['foot']; f0=nm(t0-h0); f1=nm(t1-h1); L=(np.linalg.norm(t1-h1)-.014)/np.linalg.norm(t0-h0); u=np.array([0,1,0.]); F0=np.stack([f0,u,np.cross(f0,u)],1); F1=np.stack([f1,u,np.cross(f1,u)],1)
    ky=(b['an'][1]-y1-.008)/(a['an'][1]-y0); kw=(w1-.014)/w0; M=F1@np.diag([L,ky,kw])@F0.T; A=np.array([h0[0],y0,h0[2]]); B=np.array([h1[0],y1+.008,h1[2]])+f1*.007; g['ft']=(M,B-M@A,None); print(e,'foot',L,ky,kw)
    SEG[e]=g
ARM=r'(?i)humerus|radius|ulna|carpal|scaphoid|lunate|triquet|pisiform|trapezi(um|oid) bone|capitate|hamate|of hand|brachi(alis|oradialis)|brachial fascia|antebrach|extensor (carpi|digitorum$|digitorum\.|digiti|pollicis|indicis)|flexor (carpi|digitorum prof|pollicis)|flexor digitorum superf|pollicis|pronator|supinator|anconeus|palmar|hand|of wrist|head of triceps|bicipito|digits of'
TOR=r'(?i)\brib\b|sternum|vertebra|clavicle|scapula|trapezius|serratus|intercostal|oblique muscle|rectus abd|levator|diaphragm|iliocost|longiss|spinalis|multif|rotator|rhomb|scalen|subclav|xiphoid|sacrum|coccy|quadratus lumb|transvers|psoas|pectoralis minor|lat_|lung|bronch|liver|abdom|cost|nodes'
def chain(p,a,b,rad): d=nm(b-a); w=p-a; t=w@d; L=np.linalg.norm(b-a); c=np.clip(t,0,L); return t,np.linalg.norm(w-c[:,None]*d,axis=1)
def pose(n,p,J):
    """weights over segments (source pose if J is ZJ): list of (seg,weight), torso weight"""
    out=[]; tw=np.ones(len(p))
    for e,s in(('L',1),('R',-1)):
        j=J[e]; side=p[:,0]*s>0
        if n and n[-2:]=={'L':'.r','R':'.l'}[e]: continue
        # arm
        t,d=chain(p,j['sh'],j['el'],0); t2,d2=chain(p,j['el'],j['wr'],0); t3,d3=chain(p,j['wr'],j['mcp'][2],0)
        if n and re.search(ARM,n) and not re.search('foot|hallucis|ankle|digitorum (longus|brevis)|digits of foot',n): wa=np.ones(len(p)) if not re.search('head of triceps|biceps brachii',n) else ss(t,-.05,.02)
        elif n and re.search(TOR,n): wa=np.zeros(len(p))
        else:
            wa=ss(t,-.03,.05)*(ss(-d,-.05,-.022) if n and 'Latissimus' in n else ss(-d,-.085,-.04)); far=(d2<.06)|((np.minimum(d3,np.min([chain(p,j['mcp'][i],j['tip'][i],0)[1] for i in range(5)],0))<.05)); wa=np.where(far&(np.abs(p[:,0])>np.abs(j['sh'][0])+.0),1,wa)*side
        wf=ss(t2,-.025,.025); wh=ss(t3,-.012,.012)
        if n and re.search('Humerus',n): wf[:]=0
        if n and re.search('^(Radius|Ulna)',n): wf[:]=1; wh[:]=0
        fi=np.stack([chain(p,j['mcp'][i],j['tip'][i],0)[1] for i in range(5)]); b=np.argmin(fi,0); wfing=np.zeros((5,len(p)))
        for i in range(5): tt=chain(p,j['mcp'][i],j['tip'][i],0)[0]; wfing[i]=(b==i)*ss(tt,-.008,.008)
        tc,dc=chain(p,j['cmc'],j['mcp'][0],0); wth=ss(tc,-.008,.01)*ss(-dc,-.022,-.012)*(1-wfing.sum(0))
        m=n and re.match(r'(Distal|Middle|Proximal) phalanx of (\w+) finger of hand',n)
        if m: i=['first','second','third','fourth','fifth'].index(m[2]); wfing[:]=0; wfing[i]=1; wth[:]=0; wh[:]=1; wf[:]=1
        elif n and re.search('metacarpal bone|Scaph|Lunate|Triq|Pisi|Trapezi(um|oid) bone|Capit|Hamate',n): wfing[:]=0; wh[:]=1; wf[:]=1; wth[:]=1 if 'First meta' in n else 0
        out+= [(e,'ua',wa*(1-wf)),(e,'fa',wa*wf*(1-wh)),(e,'th',wa*wf*wh*wth),(e,'ha',wa*wf*wh*(1-wth-wfing.sum(0)))]+[(e,f'f{i}',wa*wf*wh*wfing[i]) for i in range(5)]
        # leg
        t,d=chain(p,j['hip'],j['kn'],0); wl=ss(t,-.03,.075)*ss(-d,-.17,-.11)*side; wl=np.where((p[:,1]<j['hip'][1]-.16)&side,1,wl)*(1-(wa>0)); t2=chain(p,j['kn'],j['an'],0)[0]; ws=ss(t2,-.03,.03)
        an=p[:,1]; wft=ss(-an,-(j['an'][1]+.012),-(j['an'][1]-.014))
        if n:
            if re.match('Femur',n): wl[:]=1; ws[:]=0; wft[:]=0
            if re.match('Tibia|Fibula',n): wl[:]=1; ws[:]=1; wft[:]=0
            if re.match('Patella',n): wl[:]=1; ws[:]=.5; wft[:]=0
            if re.search('Hip bone|Sacrum|Coccy',n): wl[:]=0
            if re.match('Calcaneus|Talus|Cuboid|Navic|.*cuneif|.*metatarsal bone|.*finger of foot|Sesamoid',n): wl[:]=1; ws[:]=1; wft[:]=1
        out+=[(e,'tg',wl*(1-ws)),(e,'sk',wl*ws*(1-wft)),(e,'ft',wl*ws*wft)]; tw=tw-wa-wl
    return out,np.clip(tw,0,1)
# limb anchors keep the smooth warp still around shoulders and hips
for e in 'LR':
    pair(ZJ[e]['sh'],TJ[e]['sh']); pair(ZJ[e]['hip'],TJ[e]['hip'])
src=np.array(src); dst=np.array(dst)
def tps(src,dst,lam):
    n=len(src); K=np.linalg.norm(src[:,None]-src[None],axis=2); A=np.zeros((n+4,n+4)); A[:n,:n]=K+lam*np.eye(n); A[:n,n]=1; A[:n,n+1:]=src; A[n,:n]=1; A[n+1:,:n]=src.T
    c=np.linalg.solve(A,np.vstack([dst,np.zeros((4,3))]))
    def f(p):
        o=np.empty_like(p)
        for i in range(0,len(p),20000): q=p[i:i+20000]; o[i:i+20000]=np.linalg.norm(q[:,None]-src[None],axis=2)@c[:n]+c[n]+q@c[n+1:]
        return o
    return f
W=tps(src,dst,.0025); r=W(src)-dst; print('landmarks',len(src),'residual mm mean/max',1e3*np.linalg.norm(r,axis=1).mean(),1e3*np.linalg.norm(r,axis=1).max())
XS,XD=[],[]
def xp(a,b): XS.append(a); XD.append(b)
def zz(k): return np.vstack([Z[x]['v'] for x in Z if re.match(k,x)])
def hh(k): return np.vstack([d['v'] for x,d in D.items() if re.search(k,x)]).astype(float)
top=lambda q:q[q[:,1]>q[:,1].max()-.006].mean(0); bot=lambda q:q[q[:,1]<q[:,1].min()+.006].mean(0)
xp(top(zz('Aortic arch')),top(hh('_aortic_arch$'))); xp(bot(zz('Ascending aorta')),bot(hh('_ascending_aorta$'))); xp(top(zz('Superior vena cava')),top(hh('superior_vena_cava$'))); xp(bot(zz('Superior vena cava')),bot(hh('superior_vena_cava$')))
for e,n in(('l','left'),('r','right')): a,b=zz('Kidney.'+e),hh(f'kidney_capsule_{e.upper()}$'); xp(box(a),box(b)); xp(top(a),top(b)); xp(bot(a),bot(b))
xp(bot(zz('Inferior vena cava .abd')),bot(hh('inferior_vena_cava'))); xp(bot(zz('Abdominal aorta')),bot(hh('descending_aorta')))
S2,D2=np.vstack([src,XS]),np.vstack([dst,XD]); W2=tps(S2,D2,.004)
def warp(n,p):
    out,tw=pose(n,p,ZJ); in2=Z[n]['path'][0][0]=='5' or re.match('Suprarenal',n); q=(W2 if in2 else W)(p)*tw[:,None]; tot=tw.copy()
    for e,k,w in out:
        if w.max()>0: M,T,_=SEG[e][k]; q+=w[:,None]*(p@M.T+T); tot+=w
    return q/tot[:,None]
USE={}
SKIP=r"(?i)bursa|fascia|sheath|retinac|septum of|ligament|\.g$|\.j$|\.t$|aponeurosis|tarsus|intermuscular|tendinous|trochlea"
for k,d in Z.items():
    c=d['path'][0]
    if c[0] in '14' and not re.search(SKIP,k): USE[k]='b' if c[0]=='1' else 'm'
    elif re.search('Epicranial apon|Iliotibial tract|Calcaneal tendon|Plantar apon',k): USE[k]='m'
    elif c[0]=='5' and d['type']=='CURVE': USE[k]={'Artery':'a','Vein':'v','Pulmonary artery':'pa','Pulmonary vein':'pv'}.get(d['mats'][0] if d['mats'] else '','x')
    elif c[0]=='7' and d['type']=='CURVE' and d['mats'] and d['mats'][0].startswith('Nerve'): USE[k]='n'
    elif re.match(r'Stomach|Oesophagus|Esophagus|Suprarenal gland|Thyroid gland|Testis|Epididymis|Corpus (cav|spon)|Glans|Cochlea|Semicirc|Vestibule|.*parathyroid|Adenohyp|Neurohyp|Ductus def|Pineal|Penis|Lacrimal gland|Costal cart|Auricle|Auricular|External acoustic|Tympanic|Urethra|Nasal cavity|Mucosa of nasal|Pharynx|Naso|Oropha|Laryngoph|Cauda',k) or c[0]=='6': USE[k]='o'
USE={k:v for k,v in USE.items() if v!='x'}
R={k:dict(v=warp(k,Z[k]['v']),t=Z[k]['t'],c=USE[k],par=Z[k]['par'],path=Z[k]['path']) for k in USE}

# ---- abdominal wall follows the belly
fat=.006 if sx=='m' else .017
yT,yB=H('X_thoracic_vertebra_11')[:,1].mean(),H('X_sacrum')[:,1].min()+.03; ys=np.linalg.norm
spz=np.array([[H(b)[:,1].mean(),np.median(H(b)[:,2])] for b in Vt[14:]]); spz=spz[np.argsort(spz[:,0])]
WALL=[k for k in R if re.search('abdominal oblique|Rectus abdominis|Transversus abdominis|Linea alba|Pyramidalis',k)]
def cyl(p): z=np.interp(p[:,1],spz[:,0],spz[:,1]); a=np.arctan2(p[:,2]-z,p[:,0]-(0 if sx=='m' else -.006)); return a,np.hypot(p[:,2]-z,p[:,0]-(0 if sx=='m' else -.006))
def rmap(p,q):
    a,r=cyl(p); NA,NY=48,40; G=np.full((NY,NA),np.nan); ia=((a+np.pi)/(2*np.pi)*NA).astype(int)%NA; iy=((p[:,1]-(yB-.08))/(yT+.12-yB+.08)*NY).astype(int); ok=(iy>=0)&(iy<NY)
    import collections; B=collections.defaultdict(list)
    for x,y,v in zip(iy[ok],ia[ok],r[ok]): B[x,y].append(v)
    for (x,y),v in B.items(): G[x,y]=np.quantile(v,q)
    idx=np.array(np.nonzero(~np.isnan(G))).T; bad=np.array(np.nonzero(np.isnan(G))).T
    if len(bad): G[tuple(bad.T)]=G[tuple(idx[cKDTree(idx).query(bad)[1]].T)]
    return gaussian_filter(G,(1.2,1.2),mode=('nearest','wrap')),NA,NY
tsk=(np.abs(skin[:,0])<.19)&(skin[:,1]>yB-.1)&(skin[:,1]<yT+.14)
Gs,NA,NY=rmap(skin[tsk],.5); Gw,_,_=rmap(np.vstack([R[k]['v'] for k in WALL]),.93)
from scipy.ndimage import map_coordinates
def samp(G,p):
    a,r=cyl(p); return map_coordinates(np.pad(G,((0,0),(2,2)),mode='wrap'),[(p[:,1]-(yB-.08))/(yT+.12-yB+.08)*NY-.5,(a+np.pi)/(2*np.pi)*NA-.5+2],order=1,mode='nearest'),a,r
for k in WALL:
    p=R[k]['v']; rs,a,r=samp(Gs,p); rw,_,_=samp(Gw,p); g=np.clip((rs-fat)/rw,.8,1.7); w=ss(np.sin(a),-.25,.25)*ss(p[:,1],yB-.03,yB+.05)*ss(-p[:,1],-(yT+.07),-(yT-.03)); f=1+(g-1)*w; z=np.interp(p[:,1],spz[:,0],spz[:,1]); x0=0 if sx=='m' else -.006
    R[k]['v']=np.c_[x0+(p[:,0]-x0)*f,p[:,1],z+(p[:,2]-z)*f]; 
# ---- nothing may cross the skin: compress the outer millimetres, keeping the order of the layers
hand=np.array([TJ[e]['wr'] for e in 'LR'])
def inside(p,m,DD):
    dd,i=Tsk.query(p,k=6,workers=-1); w=1/(dd+1e-4); w/=w.sum(1,keepdims=True); n=nm((sn[i]*w[...,None]).sum(1)); d=(((p[:,None]-skin[i])*sn[i]).sum(2)*w).sum(1)
    h=(np.min([np.linalg.norm(p-q,axis=1) for q in hand],0)<.2)&(np.abs(p[:,0])>.33); m=np.where(h,.0012,m); DD=np.where(h,.004,DD); x=d+DD; t=np.where(x>0,-DD+(DD-m)*np.tanh(x/(DD-m)),d); return p+n*(t-d)[:,None],(d>0).sum()
c=0
for k,d in R.items():
    d['v'],o=inside(d['v'],{'b':.0042,'m':.0028}.get(d['c'],.0022),.013); d['v'],o2=inside(d['v'],.001,.002); d['v'],o2=inside(d['v'],.001,.002); c+=o
    if re.match('Testis|Epidid',k): d['v'][:,0]*=.8
print('verts that were outside',c)
print('warped',len(R),sum(len(d['v']) for d in R.values()))
pickle.dump(dict(R=R,TJ=TJ,ZJ=ZJ,src=src,dst=dst),open(f'raw/w_{sx}.pkl','wb'),4)
