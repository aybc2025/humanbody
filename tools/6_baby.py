"""Builds the growing baby: one body surface and the organs inside it, in the same points at 13 ages, so the app can blend between them.
Sizes are set so that crown to rump is 1 at every age. Uses the organs in models/body-f-lite.bin and raw/w_f.pkl.
Needs: pip install numpy scipy scikit-image meshoptimizer. Use: python3 6_baby.py"""
import json,struct,pickle,numpy as np,meshoptimizer as mo
from skimage.measure import marching_cubes
SRC='../models/body-f-lite.bin'; OUT='../models/baby.bin'
W=np.array([3,3.6,4.3,5,6,7,8,10,13,17,22,28,38.])
def T(*v): return np.array(v,float)
K=dict(
 L  =T(.86,.86,.84,.74,.66,.62,.60,.62,.64,.65,.66,.66,.66),   # back, rump to neck
 B  =T(35,105,175,170,150,125,105,88,78,70,64,64,68),          # how curled, degrees
 nb =T(10,25,40,34,26,18,12,6,2,-2,-4,-4,-4),                # chin tucked in
 hr =T(.12,.145,.18,.215,.245,.255,.25,.225,.20,.19,.182,.176,.172),
 hw =T(.10,.095,.10,.11,.125,.135,.14,.14,.138,.135,.137,.150,.176),
 dp =T(.15,.19,.24,.27,.28,.28,.27,.26,.25,.245,.247,.27,.30),
 tail=T(.12,.20,.27,.22,.13,.06,.01,0,0,0,0,0,0),
 ua =T(.0,.0,.03,.05,.07,.09,.105,.13,.15,.165,.175,.18,.18), fa=T(0,0,.015,.03,.05,.075,.09,.115,.135,.15,.155,.158,.158), ha=T(0,0,.015,.04,.06,.075,.085,.10,.12,.135,.14,.145,.15),
 th =T(0,0,.012,.035,.055,.08,.095,.12,.15,.175,.19,.198,.20), sh=T(0,0,.01,.022,.04,.065,.08,.105,.135,.16,.172,.178,.18), fo=T(0,0,.01,.028,.045,.06,.075,.09,.115,.14,.16,.175,.185),
 ar =T(.01,.02,.045,.046,.042,.040,.038,.034,.032,.032,.035,.044,.058), lr=T(.01,.015,.04,.044,.044,.044,.043,.040,.040,.042,.047,.060,.084),
 fin=T(0,0,0,0,.15,.6,1,1,1,1,1,1,1), pose=T(0,0,0,.05,.1,.2,.35,.6,.85,1,1,1,1), hb=T(.03,.055,.075,.07,.05,.025,.01,0,0,0,0,0,0), face=T(.2,.3,.42,.5,.6,.7,.8,.88,.94,1,1,1,1), chub=T(0,0,0,0,0,0,0,0,.05,.12,.2,.5,1), eye=T(0,0,.1,.2,.4,.6,.8,1,1,1,1,1,1), gyri=T(0,0,0,0,0,0,0,0,0,0,.12,.45,1))
nm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12); X=np.array([1,0,0.])
class Age:
    def __init__(s,i,**kw):
        for k in K: setattr(s,k,float(K[k][i]))
        s.open=0
        for k in kw: setattr(s,k,kw[k])
        n=81; u=np.linspace(0,1,n); b=np.radians(s.B); a=-b*.5+b*u; d=np.stack([0*a,np.cos(a),np.sin(a)],1)*s.L/(n-1); s.u=u; s.a=a; s.C=np.cumsum(np.vstack([[0,0,0],d[:-1]]),0)
        s.prof=lambda q:np.interp(q,[-.1,0,.12,.35,.6,.8,.92,1,1.15],[.45,.72,.9,1.04,1.0,.95,.80,.52,.45]); s.pd=lambda q:np.interp(q,[-.1,0,.12,.35,.6,.8,.92,1,1.15],[.45,.66,.84,1.05,1.0,.86,.7,.55,.5])
        s.neck=s.at(1,0,.5); an=s.a[-1]+np.radians(s.nb); s.hu=np.array([0,np.cos(an),np.sin(an)]); s.hf=np.array([0,-np.sin(an),np.cos(an)]); s.hc=s.neck+s.hu*s.hr*.86+s.hf*s.hr*.22
        P=s.pose; mix=lambda a,b:nm((1-P)*nm(np.array(a,float))+P*nm(np.array(b,float))); s.J={}
        for e,x in(('L',1),('R',-1)):
            m=np.array([x,1,1.]); q=s.at(.85,x*.80,.52); up=mix([.62,-.50,.60],[.42,-.72,.55])*m; fo=mix([.10,-.05,1],[-.30,.40,.80] if x>0 else [-.16,.62,.70])*m; ha=mix([-.05,.10,1],[-.42,.72,.42])*m
            el=q+up*s.ua; wr=el+fo*s.fa; hd=wr+ha*s.ha; hq=s.at(.06,x*.52,.55); th=mix([.7,-.3,.65],[.42,.42,.80] if x>0 else [.44,.30,.84])*m; sh=mix([.5,-.5,.7],[-.42,-.86,.22] if x>0 else [-.30,-.88,.12])*m; ft=mix([.3,-.45,.85],[-.30,-.30,.86])*m
            if s.open: q=s.at(.85,x*.80,.52); up=nm(np.array([1,.15,.25]))*m; fo=nm(np.array([1,.1,.35]))*m; ha=nm(np.array([1,.1,.4]))*m; el=q+up*s.ua; wr=el+fo*s.fa; hd=wr+ha*s.ha; th=nm(np.array([.75,-.35,.75]))*m; sh=nm(np.array([.55,-.75,.45]))*m; ft=nm(np.array([.35,-.2,.95]))*m
            kn=hq+th*s.th; an_=kn+sh*s.sh; s.J[e]=dict(sh=q,el=el,wr=wr,hd=hd,hip=hq,kn=kn,an=an_,ft=an_+ft*s.fo,x=x,hdir=ha,fdir=ft,sdir=sh)
    def at(s,q,x,d):   # q along the back, x across (-1 to 1), d from the back (0) to the belly (1)
        q=np.asarray(q,float); C=np.stack([np.interp(q,s.u,s.C[:,k]) for k in range(3)],-1); a=np.interp(q,s.u,s.a); ov=np.where(q<0,q,np.where(q>1,q-1,0.)); C=C+np.stack([0*a,np.cos(a),np.sin(a)],-1)*(ov*s.L)[...,None]; N=np.stack([0*a,-np.sin(a),np.cos(a)],-1)
        return C+np.asarray(x)[...,None]*s.hw*s.prof(q)[...,None]*X+N*(np.asarray(d)*s.dp*s.pd(q))[...,None]
    def head(s,p): return s.hc+(p[...,0:1]*X+p[...,1:2]*s.hu+p[...,2:3]*s.hf)*s.hr
    def prims(s):  # (kind, a, b, ra, rb / radii, frame, smoothness)
        o=[]; ell=lambda c,r,F,k:o.append(('e',c,None,np.array(r),None,F,k)); cone=lambda a,b,r,q,k:o.append(('c',a,b,r,q,None,k))
        for i in range(9):
            q=i/8*1.0; a=np.interp(q,s.u,s.a); F=np.stack([X,[0,np.cos(a),np.sin(a)],[0,-np.sin(a),np.cos(a)]]); pd=s.dp*s.pd(q)/2; ell(s.at(q,0,.5),[s.hw*s.prof(q),max(s.L/8*1.25,pd*.55),pd],F,.045)
        H=np.stack([X,s.hu,s.hf]); h=s.hr; f=s.face; c=s.chub; HP=lambda *p:s.head(np.array(p,float)); cone(s.at(.95,0,.5),s.head(np.array([0,-.3,-.05])),s.hw*.52,h*.46,.05)
        hb=max(s.hb,.002); ell(s.at(.66,0,.93),[hb*1.1,hb*1.1,hb],H,.03); ell(HP(0,.08,-.08),[.80*h,.86*h,1.0*h],H,.05); ell(HP(0,-.42,.34),[.52*h*f**.3,.50*h*f**.5,(.42+.14*f)*h],H,.09*h/.17); ell(HP(0,-.76*f-.03,.50*f+.1),[.20*h*f,.15*h*f,.17*h*f],H,.05)
        for x in(1,-1): ell(HP(x*(.30+.04*c),-.50,.55),[(.18+.10*c)*h*f,(.18+.09*c)*h*f,(.18+.09*c)*h*f],H,.05); e=s.eye; ell(HP(x*(.68-.36*e),-.14-.04*e,.48+.36*e),[(.13+.015*c)*h,.10*h,.09*h],H,.02); ell(HP(x*(.72+.075*e),-.55+.30*e,.0-.05*e),[.05*h+.03*h*e,(.10+.10*e)*h,(.08+.055*e)*h],H,.012)
        if 1:
            g=max((f-.7)/.3,.02); cone(HP(0,-.18,.86),HP(0,-.36,1.0),.055*h*g+.001,.085*h*g+.001,.03); [ell(HP(x*.075,-.385,.96),[.05*h*g+.0005]*3,H,.02) for x in(1,-1)]; ell(HP(0,-.565,.89),[.135*h*g+.001,.035*h*g+.001,.06*h*g+.001],H,.016); ell(HP(0,-.645,.86),[.115*h*g+.001,.035*h*g+.001,.06*h*g+.001],H,.016)
        tl=max(s.tail,.006); cone(s.at(0,0,.42),s.at(-tl/s.L,0,.40),s.hw*.55,.012,.04)
        for e,j in s.J.items():
            r=s.ar; l=s.lr; cone(j['sh'],j['el'],r*1.12,r*.95,.035); cone(j['el'],j['wr'],r*.98,r*.66,.012); cone(j['hip'],j['kn'],l*1.3,l*.98,.04); cone(j['kn'],j['an'],l*.95,l*.62,.012)
            hd,x=j['hdir'],j['x']; side=nm(np.cross(hd,[x*.8,.1,-.6])); nr=nm(np.cross(side,hd)); Lh=s.ha; F=np.stack([side,hd,nr]); g=s.fin; pw=max(.27*Lh,r*.55*(1-g)); ell(j['wr']+hd*Lh*.28,[pw,Lh*.30+.002,max(.13*Lh,.004)],F,.012)
            for i,(o_,ln) in enumerate(((-.20,.40),(-.068,.46),(.068,.44),(.20,.34))): b=j['wr']+hd*Lh*.46+side*o_*Lh; dr=nm(hd+side*o_*.5+nr*(.35+.55*s.pose)*x); rr=max(.058*Lh,.0035); cone(b,b+dr*Lh*ln*max(g,.05),rr,rr*.85,.004)
            b=j['wr']+hd*Lh*.14-side*.20*Lh; dr=nm(hd*.72-side*.75+nr*.25*x); rr=max(.068*Lh,.0035); cone(b,b+dr*Lh*.40*max(g,.05),rr,rr*.85,.006)
            fd=j['fdir']; Lf=s.fo; sd=nm(np.cross(fd,-j['sdir'])); up=nm(np.cross(sd,fd)); heel=j['an']-fd*Lf*.12+j['sdir']*l*.35; cone(heel,heel+fd*Lf*.62,max(.15*Lf,.004),max(.13*Lf,.004),.015)
            for i in range(5): o_=(i-2)*.095; rr=max((.088 if (i==0)==(x>0) and i in(0,4) or (i==4)==(x<0) and i in(0,4) else .060)*Lf,.003); b=heel+fd*Lf*(.68-.02*abs(i-2))+sd*o_*Lf; cone(b,b+fd*Lf*.12*max(g,.05),rr,rr*.9,.006)
        return o
def sdp(q,p):
    k,a,b,r1,r2,F,_=q
    if k=='e': l=(p-a)@F.T; k0=np.linalg.norm(l/r1,axis=-1); k1=np.linalg.norm(l/r1**2,axis=-1)+1e-9; return k0*(k0-1)/k1
    ba=b-a; h=np.clip(((p-a)@ba)/(ba@ba+1e-12),0,1); return np.linalg.norm(p-a-h[...,None]*ba,axis=-1)-(r1+(r2-r1)*h)
def sdf(P,p):
    d=None
    for q in P:
        e=sdp(q,p); k=q[6]
        if d is None: d=e
        else: h=np.maximum(k-np.abs(d-e),0)/k; d=np.minimum(d,e)-h*h*k*.25
    return d
def grad(P,p,e=5e-4): return nm(np.stack([sdf(P,p+np.eye(3)[i]*e)-sdf(P,p-np.eye(3)[i]*e) for i in range(3)],-1))
A=[Age(i) for i in range(len(W))]; PR=[a.prims() for a in A]; Z=A[-1]; O_=Age(len(W)-1,open=1,ar=.044,lr=.058,chub=.7); OP=O_.prims(); nC=len(OP)-32
ROOT={}; tag=np.zeros(len(OP),int)   # 0 trunk and head; then for each side: 1 upper arm, 2 rest of arm, 3 thigh, 4 rest of leg
for sd in range(2):
    for j in range(16): tag[nC+16*sd+j]=1+4*sd+{0:0,1:1,2:2,3:3}.get(j,1 if j<10 else 3)
# ---- surface at birth, then the same points pulled onto every younger shape
lo,hi=np.array([-.74,-.42,-.24]),np.array([.74,1.12,.74]); st=.0056; g=[np.arange(lo[i],hi[i],st) for i in range(3)]; vol=np.empty([len(x) for x in g],np.float32)
for i,x in enumerate(g[0]): yy,zz=np.meshgrid(g[1],g[2],indexing='ij'); vol[i]=sdf(OP,np.stack([np.full_like(yy,x),yy,zz],-1))
v,t,_,_=marching_cubes(vol,0,spacing=(st,)*3); v=v+lo; print('surface',len(v),len(t))
o=np.zeros(t.size,np.uint32); e=np.zeros(1,np.float32); n=mo.simplify(o,t.reshape(-1).astype(np.uint32),v.astype(np.float32),target_index_count=42000*3,target_error=.02,result_error=e); t=o[:n].reshape(-1,3).astype(int); m=np.unique(t); r=np.zeros(len(v),int); r[m]=np.arange(len(m)); v=v[m]; t=r[t]
edge=np.vstack([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]])
def follow(v,a,b,Pa,Pb):   # carry points with the pieces they belong to
    D=np.stack([sdp(q,v) for q in Pa]); w=np.exp(-(D-D.min(0))/.010); w/=w.sum(0); out=np.zeros_like(v)
    for q,s,ww in zip(Pa,Pb,w):
        if ww.max()<1e-3: continue
        if q[0]=='e': loc=((v-q[1])@q[5].T)/q[3]; y=s[1]+(loc*s[3])@s[5]
        else:
            ba=q[2]-q[1]; bs=s[2]-s[1]; h=((v-q[1])@ba)/(ba@ba+1e-12); hc=np.clip(h,0,1); rad=v-q[1]-hc[:,None]*ba; ra=q[3]+(q[4]-q[3])*hc; rs=s[3]+(s[4]-s[3])*hc; d1,d2=nm(ba),nm(bs); vv=np.cross(d1,d2); c=d1@d2; Kx=np.array([[0,-vv[2],vv[1]],[vv[2],0,-vv[0]],[-vv[1],vv[0],0]]); R=np.eye(3)+Kx+Kx@Kx/(1+c+1e-6); y=s[1]+hc[:,None]*bs+(rad@R.T)*(rs/ra)[:,None]
        out+=y*ww[:,None]
    return out
own=tag[np.argmin(np.stack([sdp(q,v) for q in OP]),0)]
def allow(b):
    if b==0: return np.isin(tag,[0,1,3,5,7])
    base=b if b%2 else b-1; return (tag==base)|(tag==base+1)|((tag==0) if b%2 else False)
SETS=[np.nonzero(allow(b))[0] for b in range(9)]+[np.arange(len(tag))]
def bsdf(P,y): d=np.zeros(len(y)); [d.__setitem__(own==b,sdf([P[q] for q in SETS[b]],y[own==b])) for b in range(10) if (own==b).any()]; return d
def bgrad(P,y,e=5e-4): return nm(np.stack([bsdf(P,y+np.eye(3)[i]*e)-bsdf(P,y-np.eye(3)[i]*e) for i in range(3)],-1))
def settle(P,y,n,whole=False):
    if whole: own_=own.copy(); own[:]=9
    for it in range(n):
        y=y-bgrad(P,y)*np.clip(bsdf(P,y),-.02,.02)[:,None]
        if it<n-3: cnt=np.bincount(edge[:,0],minlength=len(y)); mean=np.stack([np.bincount(edge[:,0],y[edge[:,1],k],len(y)) for k in range(3)],1)/cnt[:,None]; L=mean-y; N=bgrad(P,y); L-=N*(L*N).sum(1,keepdims=True); y=y+L*(.7 if whole else .35)
    if whole: own[:]=own_
    return y
S=[None]*len(A); S[-1]=settle(PR[-1],follow(v,O_,A[-1],OP,PR[-1]),9); S[-2]=settle(PR[-2],follow(v,O_,A[-2],OP,PR[-2]),9)
for i in range(len(A)-3,-1,-1): S[i]=settle(PR[i],follow(S[i+1],A[i+1],A[i],PR[i+1],PR[i]),45 if W[i]<6.5 else 14,W[i]<6.5); print('age',W[i],'left',round(float(np.abs(bsdf(PR[i],S[i])).max())*1000,2))
# ---- organs
b=open(SRC,'rb').read(); hn=struct.unpack('<I',b[4:8])[0]; H=json.loads(b[8:8+hn]); vb=8+hn; ib=vb+H['vb']; TJ=pickle.load(open('raw/w_f.pkl','rb'))['TJ']; G={}
for q in H['nodes']:
    a=mo.decode_vertex_buffer(q['nv'],16,b[vb+q['vo']:vb+q['vo']+q['vl']]); a=np.frombuffer(np.asarray(a).tobytes(),np.uint8).reshape(-1,16); p=a[:,:6].copy().view('<u2').reshape(-1,3)/65535*q['sz']+q['lo']; ix=np.asarray(mo.decode_index_buffer(q['ni'],4,b[ib+q['io']:ib+q['io']+q['il']])).view(np.uint32) if 0 else np.frombuffer(np.asarray(mo.decode_index_buffer(q['ni'],4,b[ib+q['io']:ib+q['io']+q['il']])).tobytes(),np.uint32); G[q['id'],q['s']]=(p.astype(float),ix.reshape(-1,3).astype(int),(a[:,12:15]/255.)**2,q['k'])
sp=np.vstack([G[k,''][0] for k in('chestbones','lowback')]); yb,yt=sp[:,1].min()-.03,G['neckbones',''][0][:,1].min()+.02
ys=np.linspace(sp[:,1].min(),sp[:,1].max(),14); zc=np.array([np.quantile(sp[np.abs(sp[:,1]-y)<.03][:,2],.62) for y in ys])
HW,DP=.168,.235; soft=lambda x,l=.86:np.where(np.abs(x)>l*.8,np.sign(x)*(l*.8+(1-l*.8)*.6*np.tanh((np.abs(x)-l*.8)/(1-l*.8)/.6)),x)
def trunk(p,grow=1.): q=(p[:,1]-yb)/(yt-yb); x=soft((p[:,0]+.006)/HW/np.maximum(.75,Z.prof(q)/1.0)); d=.17+(p[:,2]-np.interp(p[:,1],ys,zc))/DP; d=np.where(d>.8,.8+.13*np.tanh((d-.8)/.13),d); return ('t',np.stack([q,x,np.clip(d,.045,.95)],1))
cb=np.vstack([G['cerebrum',''][0],G['cerebellum',''][0]]); bc=(cb.min(0)+cb.max(0))/2; bs=(cb.max(0)-cb.min(0))/2
def headmap(p): return ('h',(p-bc)/bs*[.70,.70,.86]+[0,.10,-.08])
def limb(p,A0,B0,seg,r): 
    d=nm(B0-A0); l=np.linalg.norm(B0-A0); h=(p-A0)@d/l; rad=(p-A0-np.outer((p-A0)@d,d))/r; f=nm(np.array([0,0,1.])-d*d[2]); s=np.cross(d,f); return ('l',np.stack([h,rad@f,rad@s],1),seg)
def place(c,a):
    if c[0]=='t': return a.at(c[1][:,0],c[1][:,1],c[1][:,2])
    if c[0]=='h': return a.head(c[1])
    e,ja,jb,rk=c[2]; j=a.J[e]; A1,B1=j[ja],j[jb]; d=nm(B1-A1); f=nm(np.array([0,0,1.])-d*d[2]); s=np.cross(d,f); L=np.linalg.norm(B1-A1); r=getattr(a,rk); return A1+np.outer(c[1][:,0]*L,d)+np.outer(c[1][:,1]*r,f)+np.outer(c[1][:,2]*r,s)
def simp(p,t,c,n):
    if len(t)<=n: return p,t,c
    o=np.zeros(t.size,np.uint32); e=np.zeros(1,np.float32); k=mo.simplify(o,t.reshape(-1).astype(np.uint32),p.astype(np.float32),target_index_count=n*3,target_error=.6,result_error=e); t=o[:k].reshape(-1,3).astype(int); m=np.unique(t); r=np.zeros(len(p),int); r[m]=np.arange(len(m)); return p[m],r[t],c[m]
TR={'heart':1500,'aorta':900,'cava':700,'lungs':900,'trachea':500,'bronchi':900,'esophagus':250,'liver':1000,'stomach':450,'spleen':300,'pancreas':300,'smallint':1500,'colon':1100,'kidneys':450,'adrenals':250,'ureters':300,'bladder':350,'thymus':250,'thyroid':150,'spinalcord':900,'chestbones':2600,'lowback':1400,'neckbones':1200,'sacrum':700,'ribs':2600,'sternum':300,'collarbone':200,'shoulderblade':450,'pelvis':700,'humerus':260,'radius':180,'ulna':180,'femur':300,'tibia':240,'fibula':180,'handbones':1500,'footbones':1300}
BIG={'heart':1.25,'thymus':1.8,'adrenals':1.7,'liver':1.12,'kidneys':1.1,'thyroid':1.2}   # larger for a baby's size than for an adult's
out=[]
for (i,e),(p,t,c,k) in G.items():
    if i not in TR: continue
    p,t,c=simp(p,t,c,TR[i])
    if i in('humerus','radius','ulna','femur','tibia','fibula','handbones','footbones'):
        if not e: print('no side',i); continue
        j=TJ[e]; r={'humerus':('sh','el','ar',.052),'radius':('el','wr','ar',.052),'ulna':('el','wr','ar',.052),'femur':('hip','kn','lr',.085),'tibia':('kn','an','lr',.085),'fibula':('kn','an','lr',.085)}.get(i)
        if r: m=limb(p,j[r[0]],j[r[1]],(e,r[0],r[1],r[2]),r[3])
        elif i=='handbones': tip=np.array(j['tip'][2]); m=limb(p,j['wr'],tip,(e,'wr','hd','ar'),.052*1.25)
        else: h=p[np.argmin(p[:,2])]; f=p[np.argmax(p[:,2])]; m=limb(p,h*[1,0,1]+[0,p[:,1].mean(),0],f*[1,0,1]+[0,p[:,1].mean(),0],(e,'an','ft','lr'),.085)
        pos=[place(m,a) for a in A]
        if i in('handbones','footbones'):   # flatten to fit the small hand
            pass
    else:
        if i in BIG: ce=(p.min(0)+p.max(0))/2; p=ce+(p-ce)*BIG[i]
        if i=='neckbones': q=trunk(p); q[1][:,0]=.985+(q[1][:,0]-.985)*.55; m=q
        else: m=trunk(p)
        pos=[place(m,a) for a in A]
    out.append([i,e,k,t,c,pos])
# the brain as one clean surface: how far it reaches in every direction, smooth at first and folded near birth
from scipy.spatial import cKDTree
b2=open(SRC.replace('lite','hd'),'rb').read(); h2=struct.unpack('<I',b2[4:8])[0]; H2=json.loads(b2[8:8+h2]); q=[x for x in H2['nodes'] if x['id']=='cerebrum'][0]; a_=np.frombuffer(np.asarray(mo.decode_vertex_buffer(q['nv'],16,b2[8+h2+q['vo']:8+h2+q['vo']+q['vl']])).tobytes(),np.uint8).reshape(-1,16); bp=a_[:,:6].copy().view('<u2').reshape(-1,3)/65535*q['sz']+q['lo']
u=headmap(bp)[1]-[0,.10,-.08]; EL=np.array([.70,.70,.86]); ur=np.linalg.norm(u/EL,axis=1); kd=cKDTree(nm(u/EL)); nl,nk=96,150; dv=np.array([[np.sin(a)*np.cos(f),np.cos(a),np.sin(a)*np.sin(f)] for a in np.linspace(0,np.pi,nl+1) for f in np.linspace(0,2*np.pi,nk+1)[:-1]]); _,ii=kd.query(dv,k=36); rr=np.quantile(ur[ii],.86,axis=1); from scipy.ndimage import gaussian_filter as gf; rr=gf(rr.reshape(nl+1,nk),(.7,.7),mode=('nearest','wrap')).reshape(-1); t=np.array([[x*nk+y,(x+1)*nk+y,x*nk+(y+1)%nk] for x in range(nl) for y in range(nk)]+[[x*nk+(y+1)%nk,(x+1)*nk+y,(x+1)*nk+(y+1)%nk] for x in range(nl) for y in range(nk)])[:,::-1]
lowp=np.clip((dv[:,1]+.62)/.12,0,1); slit=1-.10*np.exp(-(dv[:,0]/.05)**2)*(dv[:,1]>-.2); c0=np.array([.68,.40,.33]); c=c0*(.62+.38*np.clip((rr-.80)/.17,0,1))[:,None]; g_=lambda a:a.gyri
out.append(['cerebrum','','brain',t,c,[a.head(dv*EL*((.93*slit*(.55+.45*lowp))*(1-a.gyri)+np.maximum(rr,.55)*a.gyri)[:,None]*(.86+.14*min(1,a.face))+[0,.10,-.08]) for a in A]])
p,t,c,k=G['cerebellum','']; p,t,c=simp(p,t,c,1200); m=headmap(p)[1]; ce=m.mean(0); out.append(['cerebellum','',k,t,c,[a.head(ce+(m-ce)*np.interp(w,[5,10,22,38],[.45,.55,.75,1])) for a,w in zip(A,W)]])
p,t,c,k=G['brainstem','']; p,t,c=simp(p,t,c,600); m=headmap(p)[1]; out.append(['brainstem','',k,t,c,[a.head(m) for a in A]])
th=np.linspace(0,np.pi,13); ph=np.linspace(0,2*np.pi,19)[:-1]; ev=np.array([[np.sin(a)*np.cos(f),np.sin(a)*np.sin(f),np.cos(a)] for a in th for f in ph]); et=np.array([[i*18+j,(i+1)*18+j,i*18+(j+1)%18] for i in range(12) for j in range(18)]+[[i*18+(j+1)%18,(i+1)*18+j,(i+1)*18+(j+1)%18] for i in range(12) for j in range(18)])
for e,x in(('L',1),('R',-1)): ec=np.where(ev[:,2:]>.80,np.array([.012,.02,.03]),np.where(ev[:,2:]>.55,np.array([.05,.10,.14]),np.array([.86,.84,.80]))); out.append(['eyes',e,'eye',et,ec,[a.head(np.array([x*(.66-.34*a.eye),-.145-.04*a.eye,.44+.36*a.eye])+(ev*[.115,.115,.115])@np.array([[1-.7*(1-a.eye),0,-.7*x*(1-a.eye)],[0,1,0],[.7*x*(1-a.eye),0,1-.7*(1-a.eye)]])) for a in A]])
# keep every organ under the skin
for q in out:
    for i in range(len(A)):
        y=q[5][i]; m=.0045
        for _ in range(3): d=sdf(PR[i],y); w=d>-m; y=y.copy(); y[w]-=grad(PR[i],y[w])*np.minimum(d[w]+m,.05)[:,None] if w.any() else 0
        q[5][i]=y
skin=['skin','','skin',t0:=None,None,S]; skin[3]=np.asarray(edge[:len(edge)//3]); skin[3]=np.stack([edge[:len(edge)//3,0],edge[:len(edge)//3,1],edge[len(edge)//3:2*len(edge)//3,1]],1); skin[4]=np.tile([.62,.30,.23],(len(v),1)); out.insert(0,skin)
# one scale for every age: crown to rump is 1, centred
info=[]
for i,a in enumerate(A):
    s=S[i]; body=s; c=(s.min(0)+s.max(0))/2; h=max(s[:,1].max()-s[:,1].min(),1e-6); info.append((c,1/h)); 
    for q in out: q[5][i]=(q[5][i]-c)/h
nav=[((a.at(.24,0,.99)-c)*k).tolist() for a,(c,k) in zip(A,info)]; hrt=[((a.at(.68,0,.6)-c)*k).tolist() for a,(c,k) in zip(A,info)]
nodes=[];VB=[];IB=[];nv=ni=0; R=.95
for i,e,k,t,c,pos in out:
    ix=np.asarray(t).reshape(-1).astype(np.uint32); o1=np.zeros_like(ix); mo.optimize_vertex_cache(o1,ix,len(ix),len(c)); u,f=np.unique(o1,return_index=True); od=u[np.argsort(f)]; rem=np.full(len(c),-1); rem[od]=np.arange(len(od)); o1=rem[o1].astype(np.uint32); c=c[od]; n=len(od)
    a=np.zeros((n,4),np.uint8); a[:,:3]=np.clip(np.sqrt(np.clip(c,0,1))*255,0,255); parts=[bytes(mo.encode_vertex_buffer(a,n,4))]
    for wi,y in enumerate(pos):
        if i=='skin' and W[wi]<6.5: N=grad(PR[wi],y/info[wi][1]+info[wi][0])
        elif i=='skin': N=bgrad(PR[wi],y/info[wi][1]+info[wi][0])
        else:
            tt=np.asarray(t); f=np.cross(y[tt[:,1]]-y[tt[:,0]],y[tt[:,2]]-y[tt[:,0]]); N=np.stack([sum(np.bincount(tt[:,z],f[:,ax],len(y)) for z in range(3)) for ax in range(3)],1); N=nm(N)
        N=N[od]; l1=np.abs(N).sum(1,keepdims=True)+1e-9; o2=N[:,:2]/l1; o2=np.where(N[:,2:]<0,(1-np.abs(o2[:,::-1]))*np.where(o2>=0,1,-1),o2); ob=np.clip(np.round(o2*127),-127,127).astype(np.int8); q=np.zeros((n,4),'<i2'); q[:,3]=ob.view(np.uint8).astype(np.uint16).dot([1,256]).astype(np.uint16).view(np.int16); q[:,:3]=np.clip(np.round(y[od]/R*32767),-32767,32767); parts.append(bytes(mo.encode_vertex_buffer(q,n,8)))
    I=bytes(mo.encode_index_buffer(o1,len(o1),n)); off=[]
    for x in parts: off.append([nv,len(x)]); VB.append(x); nv+=len(x)
    nodes.append(dict(id=i,s=e,k=k,nv=n,ni=len(o1),v=off,io=ni,il=len(I))); IB.append(I); ni+=len(I)
hd=json.dumps(dict(weeks=W.tolist(),r=R,navel=nav,heart=hrt,nodes=nodes,vb=nv,ib=ni)).encode(); hd+=b' '*((-len(hd))%4); open(OUT,'wb').write(struct.pack('<4sI',b'BABY',len(hd))+hd+b''.join(VB)+b''.join(IB)); print('verts',sum(q['nv'] for q in nodes),'tris',sum(q['ni'] for q in nodes)//3,'MB',(nv+ni)/1e6)
pickle.dump([(q[0],q[1],q[3],q[4],q[5]) for q in out],open('raw/baby.pkl','wb'))
