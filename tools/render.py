"""Run from the repo root: blender -b -t 2 -P tools/render.py"""
import bpy as b, os, random
from math import sin,cos,pi
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.max_bounces=2
s.cycles.use_denoising=False
s.render.film_transparent=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Studio')
s.world.color=(.17,.14,.12)
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=94
out=os.path.abspath('materials')
os.makedirs(out,exist_ok=True)
b.ops.object.camera_add()
cam=s.camera=b.context.object
cam.data.type='ORTHO'
def light(x,y,z,power,size,color):
    b.ops.object.light_add(type='AREA',location=(x,y,z))
    o=b.context.object
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    o.data.energy=power
    o.data.shape='DISK';o.data.size=size;o.data.color=color
light(-4,1.55,4.2,760,2.4,(1,.88,.72))
light(3.5,-4,2,18,4,(.85,.9,1))
light(-.7,-4,1.8,129,2.5,(1,.83,.62))
light(3,3,1,25,1.3,(1,.72,.48))

def material(name,colors,metal=False):
    m=b.data.materials.new(name);m.use_nodes=True
    nodes=m.node_tree.nodes; link=m.node_tree.links.new
    bs=nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value=.92 if metal else .04
    bs.inputs['Roughness'].default_value=.36 if metal else .87
    coords=nodes.new('ShaderNodeTexCoord')
    offset=nodes.new('ShaderNodeVectorMath');offset.operation='ADD'
    link(coords.outputs['Object'],offset.inputs[0])
    def noise(scale,detail):
        n=nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale
        n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=.7
        link(offset.outputs[0],n.inputs[0]);return n.outputs[0]
    grain=noise(65,3);vein=noise(3.2,7)
    mix=nodes.new('ShaderNodeMixRGB');mix.inputs[0].default_value=.38
    link(vein,mix.inputs[1]);link(grain,mix.inputs[2])
    ramp=nodes.new('ShaderNodeValToRGB'); r=ramp.color_ramp
    r.elements.remove(r.elements[1]);r.elements[0].position=.31;r.elements[0].color=(*colors[0],1)
    for t,col in zip([.415,.548,.635,.7],colors[1:]):r.elements.new(t).color=(*col,1)
    link(mix.outputs[0],ramp.inputs[0])
    if metal:
        link(ramp.outputs[0],bs.inputs['Base Color'])
    else:
        # Neighboring pieces shade the lower edges in the recessed tray.
        z=nodes.new('ShaderNodeSeparateXYZ');link(coords.outputs['Generated'],z.inputs[0])
        ao=nodes.new('ShaderNodeValToRGB');ao.color_ramp.elements[0].color=(.19,.14,.12,1)
        ao.color_ramp.elements[1].position=.39
        ao.color_ramp.elements.new(.12).color=(.76,.7,.66,1)
        link(z.outputs['Z'],ao.inputs[0]);shade=nodes.new('ShaderNodeMixRGB')
        shade.blend_type='MULTIPLY';shade.inputs[0].default_value=1
        link(ramp.outputs[0],shade.inputs[1]);link(ao.outputs[0],shade.inputs[2])
        link(shade.outputs[0],bs.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.19 if metal else .48
    bump.inputs['Distance'].default_value=.009 if metal else .042
    link(mix.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
    return m,offset

def bevel(o,w):
    mod=o.modifiers.new('Worn edges','BEVEL');mod.width=w;mod.segments=4;mod.harden_normals=True
    o.modifiers.new('Normals','WEIGHTED_NORMAL')

def render(name,angle,size=224):
    cam.location=(0,-10*sin(angle),10*cos(angle));cam.rotation_euler=(angle,0,0)
    cam.data.ortho_scale=2.24
    s.render.resolution_x=s.render.resolution_y=size
    s.render.filepath=os.path.join(out,name+'.webp')
    b.ops.render.render(write_still=True)

stones=[[(.04,.009,.006),(.21,.036,.018),(.43,.099,.042),(.65,.24,.13),(.98,.65,.38)],
        [(.09,.038,.009),(.36,.178,.044),(.65,.401,.143),(.86,.62,.32),(.98,.84,.59)],
        [(.005,.009,.035),(.014,.047,.135),(.037,.121,.315),(.12,.26,.43),(.55,.57,.53)]]
def masonry(seed):
    # Wedge-shaped blocks meet at the corners. A recessed core fills the joints.
    rng=random.Random(seed)
    verts,faces=[],[]
    def block(points):
        start=len(verts);verts.extend(points)
        for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            faces.append(tuple(start+n for n in face))
    ring=[(-1,-1),(1,-1),(1,1),(-1,1)]
    courses=19
    dz=1.73/courses
    dr=.98/courses
    block([(x*r,y*r,z) for z,r in [(0,.953),(1.73,.014)] for x,y in ring])
    for row in range(courses-1):
        r=1-row*dr
        for side in range(4):
            a=side*pi/2
            count=max(1,round(2*r/rng.uniform(.135,.185)))
            cuts=[-1]+[-1+2*(j+rng.uniform(-.24,.24))/count for j in range(1,count)]+[1]
            for left,right in zip(cuts,cuts[1:]):
                # Broken boundary between exposed courses and surviving capstone casing.
                casing=row>=rng.randint(12,15)
                slope=dr if casing else dr*rng.uniform(.12,.48)
                front=r+rng.uniform(-.006,.006) if casing else r-rng.uniform(-.008,.024)
                points=[]
                for top in (0,1):
                    for u,outer in [(left,True),(right,True),(right,False),(left,False)]:
                        radius=front-top*slope if outer else r*.71-top*dr
                        wear=.003 if casing else .010
                        radius+=rng.uniform(-wear,wear)
                        x=u*radius+(.002 if u==left else -.002)
                        y=-radius
                        z=(row+top)*dz+(-.002 if top else .002)+rng.uniform(-wear,wear)
                        points.append((x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z))
                block(points)
    block([(x*r,y*r,z) for z,r in [(18*dz,.075),(1.73,.019)] for x,y in ring])
    mesh=b.data.meshes.new('Weathered courses');mesh.from_pydata(verts,[],faces)
    o=b.data.objects.new('Pyramid',mesh);s.collection.objects.link(o)
    mod=o.modifiers.new('Chipped arrises','BEVEL');mod.width=.006;mod.segments=1
    return o

for variant in ([] if os.getenv('COIN_ONLY') else range(3)):
    pyramid=masonry(572+variant)
    for i,palette in enumerate(stones):
        m,offset=material(['Jasper','Sandstone','Lapis'][i],palette)
        pyramid.data.materials.clear();pyramid.data.materials.append(m)
        offset.inputs[1].default_value=(2*variant,7*i,0)
        for view in range(2):render(f'stone-{view}-{i}-{variant}',view*pi/5)
    pyramid.hide_render=True
# Oxidized recesses contrast with the raised rim polished by handling.
copper,_=material('Aged copper',[(.012,.013,.008),(.066,.015,.006),(.175,.037,.012),(.29,.077,.022),(.48,.16,.053)],True)
copper.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.53
rim,_=material('Burnished copper',[(.036,.01,.004),(.16,.038,.012),(.36,.11,.031),(.58,.215,.067),(.8,.42,.18)],True)
b.ops.mesh.primitive_cylinder_add(vertices=128,radius=1,depth=.09)
o=b.context.object;o.data.materials.append(copper);bevel(o,.036)
for radius,width in [(.94,.033),(.79,.014),(.755,.009)]:
    b.ops.mesh.primitive_torus_add(major_segments=128,minor_segments=12,major_radius=radius,minor_radius=width,location=(0,0,.045))
    b.context.object.data.materials.append(rim)
for i in range(64):
    t=i*pi/32
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.027,location=(.856*cos(t),.856*sin(t),.046))
    b.context.object.data.materials.append(rim)
light(-1,1,5,58,2.5,(1,.9,.72))
render('copper',0,384)
