"""AhmedCare hospital diorama: isometric campus + separate ambulance layer.
Run: blender -b --factory-startup --python hospital.py -- <out_dir> <mode>
mode: preview | final
"""
import bpy, sys, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '.'
MODE = argv[1] if len(argv) > 1 else 'preview'

# ---------------------------------------------------------------- reset
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def hexc(h, a=1.0):
    h = h.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), a)

def mat(name, color, rough=0.5, metal=0.0, emit=None, estr=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = hexc(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat and 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = hexc(emit)
        b.inputs['Emission Strength'].default_value = estr
    return m

def window_mat(name, lit='#cfe8ff', dim='#1d4f8f', frame='#e4ecf6', strength=2.2, bias=0.25, bw=0.55, rh=0.62):
    """Curtain wall: per-window random lit/unlit panes with light mullions."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N):
        if n.type != 'OUTPUT_MATERIAL': N.remove(n)
    out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); add = N.new('ShaderNodeMath'); add.operation = 'ADD'
    comb = N.new('ShaderNodeCombineXYZ'); brick = N.new('ShaderNodeTexBrick')
    L.new(tc.outputs['Object'], sep.inputs[0]); L.new(sep.outputs[0], add.inputs[0]); L.new(sep.outputs[1], add.inputs[1])
    L.new(add.outputs[0], comb.inputs[0]); L.new(sep.outputs[2], comb.inputs[1]); L.new(comb.outputs[0], brick.inputs['Vector'])
    brick.inputs['Color1'].default_value = hexc(lit); brick.inputs['Color2'].default_value = hexc(dim)
    brick.inputs['Mortar'].default_value = hexc(frame)
    brick.inputs['Scale'].default_value = 1.0; brick.inputs['Mortar Size'].default_value = 0.045
    brick.inputs['Brick Width'].default_value = bw; brick.inputs['Row Height'].default_value = rh
    brick.inputs['Bias'].default_value = bias
    brick.offset = 0.0; brick.squash = 1.0
    glass = N.new('ShaderNodeBsdfPrincipled')
    glass.inputs['Roughness'].default_value = 0.08; glass.inputs['Metallic'].default_value = 0.2
    L.new(brick.outputs['Color'], glass.inputs['Base Color']); L.new(brick.outputs['Color'], glass.inputs['Emission Color'])
    glass.inputs['Emission Strength'].default_value = strength
    fr = N.new('ShaderNodeBsdfPrincipled'); fr.inputs['Base Color'].default_value = hexc(frame); fr.inputs['Roughness'].default_value = 0.4
    mix = N.new('ShaderNodeMixShader')
    L.new(brick.outputs['Fac'], mix.inputs['Fac']); L.new(glass.outputs[0], mix.inputs[1]); L.new(fr.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs['Surface'])
    return m

M = {
    'base': mat('Base', '#16345e', 0.7),
    'baseEdge': mat('BaseEdge', '#0c1f3b', 0.8),
    'grass': mat('Grass', '#1c8f6c', 0.85),
    'road': mat('Road', '#1a2638', 0.9),
    'line': mat('Line', '#f2f6fb', 0.5, emit='#f2f6fb', estr=0.3),
    'plaza': mat('Plaza', '#c9d6e6', 0.6),
    'white': mat('White', '#eef3f9', 0.35, coat=0.3),
    'slab': mat('Slab', '#f4f7fb', 0.3),
    'blue': mat('Blue', '#1257b0', 0.35, coat=0.4),
    'blue2': mat('Blue2', '#2f8cf0', 0.3, coat=0.4),
    'green': mat('Green', '#35d49f', 0.4, emit='#35d49f', estr=0.6),
    'crossW': mat('CrossW', '#ffffff', 0.3, emit='#ffffff', estr=4.0),
    'tree1': mat('Tree1', '#23a57c', 0.8), 'tree2': mat('Tree2', '#35c08f', 0.8), 'trunk': mat('Trunk', '#6b5a4a', 0.9),
    'pad': mat('Pad', '#1b2f4f', 0.6), 'dark': mat('Dark', '#0d1520', 0.6), 'tire': mat('Tire', '#15181d', 0.8),
    'red': mat('RedLight', '#ff4d5e', 0.3, emit='#ff4d5e', estr=6.0), 'blueL': mat('BlueLight', '#4da3ff', 0.3, emit='#4da3ff', estr=6.0),
    'cabGlass': mat('CabGlass', '#1c3550', 0.05, metal=0.3),
    'roofMech': mat('RoofMech', '#9fb2c8', 0.5, metal=0.4),
}
WIN_T = window_mat('WinTower'); WIN_W = window_mat('WinWing', bias=0.4, strength=1.8)

def box(name, size, loc, m, bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    if bevel:
        bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = bevel; bv.segments = 3; bv.limit_method = 'ANGLE'
    if parent: o.parent = parent
    return o

def cyl(name, r, d, loc, m, verts=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=loc, vertices=verts, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m)
    bpy.ops.object.shade_smooth(); return o

def sphere(name, r, loc, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=2, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale; o.data.materials.append(m); return o

coll_main = bpy.data.collections.new('Campus'); sc.collection.children.link(coll_main)
coll_amb = bpy.data.collections.new('Ambulance'); sc.collection.children.link(coll_amb)
def into(c):
    o = bpy.context.active_object
    for uc in list(o.users_collection): uc.objects.unlink(o)
    c.objects.link(o); return o

# ---------------------------------------------------------------- ground
G = 6.4
box('Base', (2 * G, 2 * G, 0.5), (0, 0, -0.25), M['base'], bevel=0.35); into(coll_main)
box('BaseSkirt', (2 * G - 0.1, 2 * G - 0.1, 0.5), (0, 0, -0.62), M['baseEdge'], bevel=0.35); into(coll_main)
# lawns
box('LawnBack', (11.6, 3.6, 0.06), (0, 4.1, 0.03), M['grass'], bevel=0.25); into(coll_main)
box('LawnLeft', (3.0, 6.0, 0.06), (-4.6, -0.6, 0.03), M['grass'], bevel=0.25); into(coll_main)
# road along the front edge (runs along X), entrance drive, plaza
ROAD_Y = -4.6
box('Road', (2 * G - 0.4, 1.7, 0.04), (0, ROAD_Y, 0.02), M['road'], bevel=0.05); into(coll_main)
for i in range(11):
    box(f'Dash{i}', (0.5, 0.08, 0.012), (-5.5 + i * 1.1, ROAD_Y, 0.046), M['line']); into(coll_main)
box('Drive', (2.2, 1.4, 0.04), (-1.6, -3.1, 0.02), M['road']); into(coll_main)
box('Plaza', (6.6, 1.3, 0.05), (0.6, -1.95, 0.025), M['plaza'], bevel=0.05); into(coll_main)
for i in range(5):  # parking bays
    box(f'Bay{i}', (0.05, 0.9, 0.012), (2.6 + i * 0.7, -3.05, 0.046), M['line']); into(coll_main)
box('Parking', (3.4, 1.2, 0.04), (3.95, -3.1, 0.02), M['road']); into(coll_main)

# ---------------------------------------------------------------- tower
TX, TY, TW, TD = 1.4, 0.9, 4.2, 3.2
FLOORS, FH = 7, 0.78
for f in range(FLOORS):
    z = 0.1 + f * FH
    box(f'TowerSlab{f}', (TW + 0.16, TD + 0.16, 0.1), (TX, TY, z + 0.05), M['slab'], bevel=0.02); into(coll_main)
    box(f'TowerGlass{f}', (TW, TD, FH - 0.1), (TX, TY, z + 0.1 + (FH - 0.1) / 2), WIN_T); into(coll_main)
top = 0.1 + FLOORS * FH
box('TowerRoof', (TW + 0.24, TD + 0.24, 0.16), (TX, TY, top + 0.08), M['pad'], bevel=0.04); into(coll_main)
PW, PDp = TW + 0.24, TD + 0.24
for nm, sz, lc in (('ParN', (PW, 0.1, 0.2), (TX, TY + PDp / 2 - 0.05, top + 0.26)), ('ParS', (PW, 0.1, 0.2), (TX, TY - PDp / 2 + 0.05, top + 0.26)),
                   ('ParE', (0.1, PDp, 0.2), (TX + PW / 2 - 0.05, TY, top + 0.26)), ('ParW', (0.1, PDp, 0.2), (TX - PW / 2 + 0.05, TY, top + 0.26))):
    box(nm, sz, lc, M['white'], bevel=0.02); into(coll_main)
# vertical blue fin with the cross sign, on the front (-y) face, right side
FIN_X = TX + TW / 2 - 0.55
box('Fin', (0.9, 0.34, top + 0.9), (FIN_X, TY - TD / 2 - 0.12, (top + 0.9) / 2), M['blue'], bevel=0.05); into(coll_main)
cy = top - 0.35
box('CrossV', (0.16, 0.06, 0.62), (FIN_X, TY - TD / 2 - 0.31, cy), M['crossW']); into(coll_main)
box('CrossH', (0.62, 0.06, 0.16), (FIN_X, TY - TD / 2 - 0.31, cy), M['crossW']); into(coll_main)
# helipad
cyl('Helipad', 1.15, 0.04, (TX - 0.4, TY + 0.1, top + 0.18), M['dark'])
into(coll_main)
bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.045, location=(TX - 0.4, TY + 0.1, top + 0.21))
o = into(coll_main); o.name = 'PadRing'; o.data.materials.append(M['green'])
bpy.ops.object.text_add(location=(TX - 0.4, TY + 0.1, top + 0.205))
t = bpy.context.active_object; t.name = 'PadH'; t.data.body = 'H'; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'
t.data.size = 1.1; t.data.extrude = 0.01; t.data.materials.append(M['crossW']); into(coll_main)
box('RoofUnit1', (0.7, 0.5, 0.35), (TX + 1.4, TY + 1.0, top + 0.35), M['roofMech'], bevel=0.04); into(coll_main)
box('RoofUnit2', (0.5, 0.5, 0.28), (TX + 1.5, TY + 0.25, top + 0.32), M['roofMech'], bevel=0.04); into(coll_main)

# ---------------------------------------------------------------- wing (2 floors) with entrance
WX, WY, WW, WD = -2.25, 0.2, 3.3, 3.0
for f in range(2):
    z = 0.1 + f * FH
    box(f'WingSlab{f}', (WW + 0.16, WD + 0.16, 0.1), (WX, WY, z + 0.05), M['slab'], bevel=0.02); into(coll_main)
    box(f'WingGlass{f}', (WW, WD, FH - 0.1), (WX, WY, z + 0.1 + (FH - 0.1) / 2), WIN_W); into(coll_main)
wtop = 0.1 + 2 * FH
box('WingRoof', (WW + 0.24, WD + 0.24, 0.16), (WX, WY, wtop + 0.08), M['white'], bevel=0.04); into(coll_main)
box('WingGreenRoof', (WW - 0.4, WD - 0.4, 0.06), (WX, WY, wtop + 0.19), M['grass'], bevel=0.1); into(coll_main)
# entrance canopy (care green) + doors
box('Canopy', (2.0, 1.0, 0.1), (WX + 0.2, WY - WD / 2 - 0.45, FH + 0.05), M['green'], bevel=0.03); into(coll_main)
for sx in (-0.65, 1.05):
    cyl(f'Post{sx}', 0.05, FH, (WX + sx, WY - WD / 2 - 0.85, FH / 2), M['white'], 12); into(coll_main)
box('Doors', (1.2, 0.05, 0.62), (WX + 0.2, WY - WD / 2 - 0.01, 0.41), M['crossW']); into(coll_main)
# small ER sign on wing roof edge
box('Sign', (1.3, 0.12, 0.34), (WX - 0.6, WY - WD / 2 - 0.02, wtop + 0.34), M['blue2'], bevel=0.03); into(coll_main)
bpy.ops.object.text_add(location=(WX - 0.6, WY - WD / 2 - 0.09, wtop + 0.34), rotation=(math.radians(90), 0, 0))
t = bpy.context.active_object; t.name = 'SignText'; t.data.body = 'EMERGENCY'; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'
t.data.size = 0.17; t.data.extrude = 0.005; t.data.materials.append(M['crossW']); into(coll_main)

# ---------------------------------------------------------------- trees
TREES = [(-5.4, 3.2, 1.0), (-4.3, 4.6, 0.8), (-2.6, 4.9, 0.9), (-0.8, 4.6, 0.75), (4.6, 4.4, 1.0), (5.4, 3.0, 0.85), (3.4, 5.0, 0.7),
         (-5.3, -1.6, 0.85), (-4.1, -2.6, 0.7), (-5.4, 0.9, 0.75), (5.5, -1.2, 0.8), (5.4, 0.6, 0.7)]
for i, (x, y, s) in enumerate(TREES):
    cyl(f'Trunk{i}', 0.07 * s, 0.5 * s, (x, y, 0.25 * s), M['trunk'], 8); into(coll_main)
    o = sphere(f'Crown{i}', 0.5 * s, (x, y, 0.75 * s), M['tree1'] if i % 2 else M['tree2'], (1, 1, 1.15)); into(coll_main)
    bpy.ops.object.shade_smooth()
# benches/lamps on plaza
for i, x in enumerate((-0.6, 1.0, 2.6)):
    cyl(f'Lamp{i}', 0.03, 0.8, (x, -2.5, 0.4), M['roofMech'], 8); into(coll_main)
    sphere(f'LampHead{i}', 0.08, (x, -2.5, 0.82), M['crossW']); into(coll_main)

# ---------------------------------------------------------------- ambulance (own collection, origin at its centre)
def build_ambulance(x, y):
    root = bpy.data.objects.new('Ambulance', None); coll_amb.objects.link(root); root.location = (x, y, 0)
    parts = []
    def add(o):
        for uc in list(o.users_collection): uc.objects.unlink(o)
        coll_amb.objects.link(o); o.parent = root; o.location = o.location - Vector((x, y, 0)); return o
    add(box('AmbBody', (1.15, 0.6, 0.6), (x - 0.12, y, 0.42), M['white'], bevel=0.06))
    add(box('AmbCab', (0.42, 0.58, 0.42), (x + 0.6, y, 0.33), M['white'], bevel=0.07))
    add(box('AmbWind', (0.05, 0.5, 0.2), (x + 0.81, y, 0.44), M['cabGlass']))
    add(box('AmbSideWin', (0.3, 0.6, 0.16), (x + 0.58, y, 0.45), M['cabGlass']))
    add(box('AmbStripe', (1.6, 0.61, 0.08), (x + 0.08, y, 0.36), M['blue2']))
    add(box('AmbCrossV', (0.07, 0.612, 0.26), (x - 0.15, y, 0.55), M['blue']))
    add(box('AmbCrossH', (0.26, 0.612, 0.07), (x - 0.15, y, 0.55), M['blue']))
    add(box('AmbLightR', (0.12, 0.16, 0.07), (x + 0.3, y - 0.13, 0.76), M['red']))
    add(box('AmbLightB', (0.12, 0.16, 0.07), (x + 0.3, y + 0.13, 0.76), M['blueL']))
    for wx in (-0.42, 0.52):
        for wy in (-0.3, 0.3):
            add(cyl(f'Wheel{wx}{wy}', 0.12, 0.08, (x + wx, wy + y, 0.13), M['tire'], 16, rot=(math.radians(90), 0, 0)))
    return root

AMB_START = (-7.4, ROAD_Y - 0.35)
AMB_END = (-1.6, ROAD_Y - 0.35)
amb = build_ambulance(*AMB_END)

# ---------------------------------------------------------------- camera: true isometric, orthographic
cam_d = bpy.data.cameras.new('CAM_Iso_Hero'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 18.6
cam = bpy.data.objects.new('CAM_Iso_Hero', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.rotation_euler = (math.radians(54.736), 0, math.radians(45))
d = 30
cam.location = Vector((d * math.sin(math.radians(45)) * math.sin(math.radians(54.736)), -d * math.cos(math.radians(45)) * math.sin(math.radians(54.736)), d * math.cos(math.radians(54.736)))) + Vector((0.2, 0, 1.15))
cam_d.clip_end = 200

# ---------------------------------------------------------------- lights: soft warm key + cool fill + rim
sun = bpy.data.lights.new('Key', 'SUN'); sun.energy = 3.2; sun.color = (1.0, 0.95, 0.88); sun.angle = math.radians(8)
so = bpy.data.objects.new('Key', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(48), math.radians(8), math.radians(-35))
fill = bpy.data.lights.new('Fill', 'SUN'); fill.energy = 0.9; fill.color = (0.55, 0.72, 1.0); fill.angle = math.radians(30)
fo = bpy.data.objects.new('Fill', fill); sc.collection.objects.link(fo); fo.rotation_euler = (math.radians(60), 0, math.radians(150))
world = bpy.data.worlds.new('W'); sc.world = world; world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = hexc('#203a63'); bg.inputs[1].default_value = 0.9

# ---------------------------------------------------------------- render settings
try:
    sc.render.engine = 'CYCLES'
except TypeError as e:
    print('ENGINE ERR', e)
sc.cycles.samples = 24 if MODE == 'preview' else 96
sc.cycles.use_denoising = True
try: sc.cycles.device = 'CPU'
except Exception: pass
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = (900, 700) if MODE == 'preview' else (1600, 1244)
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'

def proj(p):
    v = world_to_camera_view(sc, cam, Vector(p))
    return round(v.x * 100, 3), round((1 - v.y) * 100, 3)

# ---------------------------------------------------------------- pass 1: campus (ambulance hidden)
for o in coll_amb.all_objects: o.hide_render = True
sc.render.filepath = f'{OUT}/campus.png'
bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- pass 2: ambulance alone on a shadow catcher, at the END position
for o in coll_main.all_objects: o.hide_render = True
for o in coll_amb.all_objects: o.hide_render = False
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0.04))
catcher = bpy.context.active_object; catcher.name = 'ShadowCatcher'; catcher.is_shadow_catcher = True
sc.render.filepath = f'{OUT}/ambulance.png'
bpy.ops.render.render(write_still=True)

info = {'start': proj((AMB_START[0], AMB_START[1], 0.4)), 'end': proj((AMB_END[0], AMB_END[1], 0.4)),
        'entrance': proj((WX + 0.2, WY - WD / 2 - 0.6, 0.6)), 'helipad': proj((TX - 0.4, TY + 0.1, top + 0.3)),
        'cross': proj((FIN_X, TY - TD / 2 - 0.31, cy))}
print('PROJ', json.dumps(info))
with open(f'{OUT}/proj.json', 'w') as fh: json.dump(info, fh)
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/ahmedcare_hospital.blend')
print('DONE')
