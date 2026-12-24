# Small software renderer, used by 5_plan.py. Build it once: gcc -O3 -shared -fPIC ras.c -o ras.so -lm
import ctypes,numpy as np,cv2,os
L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'ras.so'))
F=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def view(items,W=400,H=900,ang=0,box=None,up=1,elev=0):
    """items: [(verts, tris, (r,g,b))] in metres, y up, z front. ang: degrees about y. box=(cx,cy,height)"""
    zb=np.full(W*H,-1e9,np.float32); im=np.full(W*H*3,24,np.uint8); a=np.radians(ang);e=np.radians(elev)
    R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); R=np.array([[1,0,0],[0,np.cos(e),-np.sin(e)],[0,np.sin(e),np.cos(e)]])@R
    if box is None:
        A=np.vstack([i[0] for i in items])@R.T; lo,hi=A.min(0),A.max(0); box=((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,max(hi[1]-lo[1],(hi[0]-lo[0])*H/W)*1.03); c=np.array([box[0],box[1],0])
    else: c=np.array([box[0],box[1],box[3] if len(box)>3 else 0])@R.T
    s=H/box[2]
    for v,t,col in items:
        p=((v@R.T-c)*s+[W/2,H/2,0]).astype(np.float32).copy(); t=np.ascontiguousarray(t,np.int32); k=np.tile(np.array(col,np.uint8),(len(t),1)) if np.ndim(col)==1 else np.ascontiguousarray(col,np.uint8)
        L.ras(F(p),F(t),len(t),F(k),W,H,F(zb),F(im))
    return im.reshape(H,W,3)[:,:,::-1]
