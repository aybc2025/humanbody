"""Reads every surface of the Z-Anatomy Blender file into raw/z.pkl. Needs: pip install bpy numpy.
Use: python3 1_read_zanatomy.py Startup.blend raw/z.pkl"""
# Dump every Z-Anatomy surface (evaluated, world space) to one pickle
import bpy,sys,pickle,numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1],use_scripts=False,load_ui=False)
top={}
def walk(c,path):
    for o in c.objects: top.setdefault(o.name,path)
    for k in c.children: walk(k,path+[k.name])
sc=bpy.context.scene
for c in sc.collection.children: walk(c,[c.name])
import collections
print(collections.Counter(m.type for o in bpy.data.objects for m in o.modifiers))
for o in bpy.data.objects:
    if any(m.type in('MIRROR','ARRAY','BOOLEAN') for m in o.modifiers) and len([1])<2: print('MOD',o.name,[m.type for m in o.modifiers][:4]) if hash(o.name)%40==0 else None
out={}
for o in bpy.data.objects:
    if o.type not in('MESH','CURVE') or o.name not in top: continue
    par=[]; p=o.parent
    while p: par.append(p.name); p=p.parent
    try:
        e=o; m=o.data if o.type=='MESH' else o.to_mesh()
    except Exception as x: print('skip',o.name,x); continue
    if m is None or len(m.vertices)==0 or len(m.polygons)==0:
        continue
    m.calc_loop_triangles()
    v=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    t=np.empty(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
    W=np.array(o.matrix_world); v=v@W[:3,:3].T+W[:3,3]
    if np.linalg.det(W[:3,:3])<0: t=t[:,::-1]
    out[o.name]=dict(v=v.astype(np.float32),t=t,path=top[o.name],par=par,type=o.type,mods=[q.type for q in o.modifiers],mats=[s.material.name if s.material else '' for s in o.material_slots])
    if o.type=='CURVE': o.to_mesh_clear()
pickle.dump(out,open(sys.argv[2],'wb'),4)
import collections
c=collections.Counter(); n=collections.Counter()
for k,d in out.items(): c['/'.join(d['path'][:2])]+=len(d['t']); n['/'.join(d['path'][:2])]+=1
for k in c: print(k,n[k],c[k])
A=np.vstack([d['v'] for d in out.values()]); print(A.min(0),A.max(0))
