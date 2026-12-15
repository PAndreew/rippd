"""Run from the repo root: blender -b -t 2 -P tools/render.py"""
import bpy as b, math, os
from mathutils import Vector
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
    bs.inputs['Roughness'].default_value=.36 if metal else .6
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
    bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.19 if metal else .29
    bump.inputs['Distance'].default_value=.009 if metal else .024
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
mesh=b.data.meshes.new('Pyramid')
ring=[(-1,-1),(1,-1),(1,1),(-1,1)]
mesh.from_pydata([(x*r,y*r,z) for z,r in [(0,1),(.1,1),(1.72,.04)] for x,y in ring],[],[(3,2,1,0),(8,9,10,11)]+[(j+i,j+(i+1)%4,j+(i+1)%4+4,j+i+4) for j in (0,4) for i in range(4)])
o=b.data.objects.new('Pyramid',mesh);s.collection.objects.link(o);bevel(o,.057)
for i,palette in enumerate(stones):
    m,offset=material(['Jasper','Sandstone','Lapis'][i],palette)
    mesh.materials.clear();mesh.materials.append(m)
    for variant in range(3):
        offset.inputs[1].default_value=(2*variant,7*i,0)
        for view in range(2):render(f'stone-{view}-{i}-{variant}',view*pi/5)
o.hide_render=True
copper,_=material('Hammered copper',[(.06,.023,.009),(.38,.115,.044),(.69,.265,.11),(.92,.44,.21),(1,.68,.39)],True)
b.ops.mesh.primitive_cylinder_add(vertices=128,radius=1,depth=.09)
o=b.context.object;o.data.materials.append(copper);bevel(o,.036)
for radius,width in [(.94,.033),(.79,.014),(.755,.009)]:
    b.ops.mesh.primitive_torus_add(major_segments=128,minor_segments=12,major_radius=radius,minor_radius=width,location=(0,0,.045))
    b.context.object.data.materials.append(copper)
for i in range(64):
    t=i*pi/32
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.027,location=(.856*cos(t),.856*sin(t),.046))
    b.context.object.data.materials.append(copper)
light(-1,1,5,82,2.5,(1,.9,.72))
render('copper',0,384)
