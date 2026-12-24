"""Reads a united body (glTF) from the Human Reference Atlas.
Use: python3 2_read_atlas.py 3d-vh-f-united.glb raw/f.pkl, and the same for m."""
import json,struct,sys,pickle,numpy as np
f=open(sys.argv[1],'rb').read(); n=struct.unpack('<I',f[12:16])[0]; g=json.loads(f[20:20+n]); B=memoryview(f)[28+n:]
CT={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8}
def acc(i):
    a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; k={'SCALAR':1,'VEC3':3,'VEC2':2,'VEC4':4}[a['type']]; o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    assert not bv.get('byteStride') or bv['byteStride']==k*CT[a['componentType']]().itemsize
    return np.frombuffer(B,CT[a['componentType']],a['count']*k,o).reshape(-1,k)
def mat(o):
    if 'matrix' in o: return np.array(o['matrix']).reshape(4,4).T
    M=np.eye(4); x,y,z,w=o.get('rotation',[0,0,0,1]); R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M[:3,:3]=R*np.array(o.get('scale',[1,1,1])); M[:3,3]=o.get('translation',[0,0,0]); return M
out={}
def w(i,M,path):
    o=g['nodes'][i]; M=M@mat(o); nm=o.get('name','?')
    if 'mesh' in o:
        vs,ts,c=[],[],0
        for p in g['meshes'][o['mesh']]['primitives']:
            v=acc(p['attributes']['POSITION']); vs.append(v); ts.append(acc(p['indices']).reshape(-1,3).astype(np.int64)+c); c+=len(v)
        v=np.vstack(vs)@M[:3,:3].T+M[:3,3]; t=np.vstack(ts)
        u,inv=np.unique(np.round(v,7),axis=0,return_inverse=True); t=inv.reshape(-1)[t]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
        if np.linalg.det(M[:3,:3])<0:t=t[:,::-1]
        mt=g['meshes'][o['mesh']]['primitives'][0].get('material'); m=g['materials'][mt] if mt is not None else {}
        k=nm
        while k in out:k+='~'
        out[k]=dict(v=u.astype(np.float32),t=t.astype(np.int32),path=path,mat=m.get('name'),col=m.get('pbrMetallicRoughness',{}).get('baseColorFactor'))
    for c in o.get('children',[]): w(c,M,path+[nm])
for r in g['scenes'][0]['nodes']: w(r,np.eye(4),[])
pickle.dump(out,open(sys.argv[2],'wb'),4); A=np.vstack([d['v'] for d in out.values()]); print(len(out),A.min(0),A.max(0))
s=[k for k in out if 'skin' in k]; print(s,[ (out[k]['v'].min(0),out[k]['v'].max(0)) for k in s])
