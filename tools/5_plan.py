"""Draws the outlines on the inside tour's plan (plan.js) from the finished models. Needs ras.so, see view.py."""

import sys,json,struct,numpy as np,cv2; from view import view; import pickle
out={}
for s in 'fm':
    D=pickle.load(open(f'raw/{s}.pkl','rb'))[f'VH_{s.upper()}_skin']; lo,hi=D['v'].min(0),D['v'].max(0); h=hi[1]-lo[1]; H=1600; W=1200
    im=view([(D['v'],D['t'],(255,255,255))],W,H,0,(0,(lo[1]+hi[1])/2,h*1.02)); m=(im.max(2)>40).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)); c=max(cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)
    c=cv2.approxPolyDP(c,2.0,True)[:,0,:]; P=(c-[W/2,H/2])/(H/1.02)*100; path='M'+'L'.join(f'{x:.1f} {y+50:.1f}' for x,y in P)+'Z'
    b=open(f'../models/body-{s}-lite.bin','rb').read(); n=struct.unpack('<I',b[4:8])[0]; N=json.loads(b[8:8+n])['nodes']
    def ce(i,side=None,f=.5,fx=.5):
        q=[x for x in N if x['id']==i and (side is None or x['s']==side)]; a=np.min([x['lo'] for x in q],0); z=np.max([x['hi'] for x in q],0); return [round((a[0]+fx*(z[0]-a[0]))/h*100,1),round((hi[1]-(z[1]-f*(z[1]-a[1])))/h*100,1)]
    d=dict(mouth=ce('tongue'),throat=ce('larynx',f=.3),windpipe=ce('trachea',f=.45),fork=ce('trachea',f=1),airsacs=ce('lungs','R',.6),heart=ce('heart',fx=.6),artery=ce('aorta',f=.72),capillary=ce('mbiceps','L',.6),stomach=ce('stomach'),gut=ce('smallint',f=.45),colon=ce('colon',f=.5,fx=.08),kidney=ce('kidneys','L',.6,.7),bladder=ce('bladder',f=.55),brain=ce('cerebrum',f=.35),eye=ce('eyes','R',.5,.4),ear=ce('innerear','L'),bone=ce('femur','R',.55),muscle=ce('mquad','L',.45))
    if s=='f': d['womb']=ce('uterus',f=.3)
    else: d['tubule']=ce('testes')
    out[s]=dict(path=path,dots=d); print(s,len(path),d)
open('../plan.js','w').write('// Outlines of the two bodies and where each stop is, in percent of body height. Made by tools/plan.py.\nexport const PLAN = '+json.dumps(out,separators=(',',':'))+';\n')
