"""Original assets for Rift Signal. Run blender -b --factory-startup -P tools/model.py."""
from pathlib import Path
from math import radians
import bpy
import bmesh
from mathutils import Euler, Vector

assert bpy.app.background, 'Use background mode with a fresh scene.'
out = Path(__file__).resolve().parents[1] / 'public' / 'models'
out.mkdir(exist_ok=True, parents=True)
bpy.ops.object.select_all(action='DESELECT')
materials = []
verts, faces, slots = [], [], []
offset = Vector((190, 0, -186))


def finish(name, hexcolor, metal=0, rough=.5, glow=0):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0):
        mat.use_nodes = True
    node = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    rgb = [pow(c / 255, 2.2) for c in bytes.fromhex(hexcolor)] + [1]
    node.inputs['Base Color'].default_value = rgb
    node.inputs['Metallic'].default_value = metal
    node.inputs['Roughness'].default_value = rough
    if glow:
        node.inputs['Emission Color'].default_value = rgb
        node.inputs['Emission Strength'].default_value = glow
    materials.append(mat)
    return len(materials)-1


black = finish('Carbon', '1a2029', .23, .47)
iron = finish('Phosphate', '49515c', .55, .37)
steel = finish('Exposed alloy', '999388', .68, .31)
orange = finish('Rescue', 'ed5114', .24, .39)
shell = finish('Ceramic', 'dfdbc5', .18, .4)
glove = finish('Ballistic weave', '544c42', 0, .86)
cyan = finish('Capacitor', '41faff', 0, .28, 3)
red = finish('Targeting array', 'ff1305', 0, .33, 7)
white = finish('Plasma', 'ffb674', 0, .21, 4)


def piece(mat, x, y, z, w, d, h, bevel=0, rot=(0,0,0), sides=0, top=1, segments=1):
    """Block or lathed solid in millimetres. Positive Y faces downrange."""
    bm = bmesh.new()
    if sides:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=sides,
                              radius1=1, radius2=top, depth=2)
    else:
        bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.scale(bm, verts=list(bm.verts), vec=Vector((w,d,h))*.5)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges)+list(bm.verts),
                        offset=bevel, segments=segments, clamp_overlap=True)
    rotation = Euler(tuple(map(radians,rot))).to_matrix()
    base = len(verts)
    bm.verts.index_update()
    for v in bm.verts:
        verts.append(tuple((rotation @ v.co + Vector((x,y,z)) + offset)*.001))
    for f in bm.faces:
        faces.append(tuple(base + v.index for v in f.verts))
        slots.append(mat)
    bm.free()


def barrel(mat, y, diameter, depth, x=0, z=0, sides=16, bevel=1):
    piece(mat,x,y,z,diameter,diameter,depth,bevel,(90,0,0),sides)


def save(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    assert not mesh.validate()
    # Box project a 12 cm tile per face for close-up paint and textile detail.
    uv = mesh.uv_layers.new()
    for face in mesh.polygons:
        axis = max(range(3), key=lambda a: abs(face.normal[a]))
        for loop in face.loop_indices:
            v = mesh.vertices[mesh.loops[loop].vertex_index].co
            uv.data[loop].uv = (v[(axis+1)%3]/.12, v[(axis+2)%3]/.12)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for m in materials:
        mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index', slots)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=str(out / (name+'.glb')), use_selection=True,
                              export_texcoords=True, export_tangents=False)
    obj.select_set(False)
    print(name, len(verts), len(faces), flush=True)
    verts.clear()
    faces.clear()
    slots.clear()


# VX-24 receiver and shoulder plate
piece(black,0,321,-8,92,438,95,14)
piece(iron,0,192,4,105,220,92,20)
piece(shell,0,225,8,110,137,89,16)
piece(orange,0,287,8,112,20,90,16)
piece(iron,0,414,1,90,208,96,12)
piece(black,0,423,-38,84,220,59,9)
piece(black,0,405,-113,58,78,158,12,(-16,0,0))
piece(iron,0,543,-103,67,86,164,8,(11,0,0))
piece(orange,0,538,-74,70,90,20,4,(11,0,0))
for s in (-1,1):
    piece(shell,s*44,412,5,17,197,66,7)
    piece(black,s*52,412,18,4,140,17,1)
    piece(iron,s*55,447,18,9,56,13,2)
    piece(orange,s*53,475,-7,4,42,15,1)
    for y in (326, 494, 275, 183):
        piece(iron,s*55,y,4,10,10,5,1,(0,90,0),6)
    for i in range(5):
        piece(black,s*55,193+i*13,9,3,5,38,1,(-17,0,0))

# Heat shroud, vented barrel and charging coils
barrel(iron,730,60,420)
barrel(black,638,92,240,sides=8,bevel=4)
barrel(shell,665,97,185,sides=8,bevel=3)
barrel(orange,755,99,29,sides=8)
for i in range(6):
    piece(black,0,590+i*26,44,28,16,5,2)
    for s in (-1,1):
        piece(black,s*44,590+i*26,0,6,16,24,2)
for i in range(4):
    barrel(black,781+i*19,77,13,sides=12)
    barrel(cyan,790+i*19,62,4,sides=12)
barrel(iron,871,66,49,sides=12)
barrel(orange,900,68,10,sides=12)
barrel(black,942,77,72,sides=10,bevel=6)
for i in range(3):
    barrel(steel,922+i*13,78,4,sides=10)
piece(black,0,886,47,16,20,44,3)
piece(cyan,0,874,62,6,4,11)

# Indexed upper rail, open reflex sight and battery meter
piece(iron,0,561,49,41,389,10,2)
for i in range(24):
    piece(black,0,366+i*16,56,52,11,9,2)
piece(black,0,427,67,87,111,23,6)
piece(iron,0,427,78,80,68,13,3)
for s in (-1,1):
    piece(iron,s*35,427,102,11,51,53,3,(0,s*6,0))
    piece(iron,s*29,427,134,12,51,27,3,(0,-s*45,0))
    piece(black,s*37,427,101,9,55,52,2,(0,s*6,0))
    piece(black,s*30,427,134,10,55,28,2,(0,-s*45,0))
    piece(orange,s*37,427,102,10,11,49,2,(0,s*6,0))
    piece(black,s*45,427,78,34,34,20,2,(0,90,0),12)
    piece(steel,s*56,427,78,22,22,4,1,(0,90,0),8)
    barrel(cyan,397,4,4,s*27,84,8,0)
piece(black,0,427,143,49,56,11,3)
piece(iron,0,427,150,43,52,5,1)
piece(black,0,355,59,82,41,44,6,(-32,0,0))
for i in range(6):
    piece(cyan if i else orange,-27+i*11,336,70,8,4,14,.8,(-32,0,0))
for i in range(2):
    piece(black,0,183+i*21,53,53,15,7,2)
    piece(iron,0,181+i*21,57,40,9,2)
piece(iron,0,82,6,89,14,71,6)
piece(black,0,75,9,71,8,55,4)
piece(orange,0,81,40,41,16,5,2)
for s in (-1,1):
    barrel(steel,70,8,3,s*27,19,6,0)
    barrel(steel,70,8,3,s*27,-2,6,0)
    for i in range(3):
        piece(black,s*43,231+i*16,49,18,9,4,1,(0,s*40,0))
for n in range(5):
    piece(iron,0,69,26-n*7,41,6,4,1)
for row, glyphs in enumerate(('101010101110101','101010100010101','101001001110111','101010101000001','010010101110001')):
    for col, bit in enumerate(glyphs):
        if bit == '1':
            piece(black,(col-7)*3.6,265-row*6,52.6,3.6,6,1)


# Gloved support hand, articulated knuckle guards and flight sleeve
piece(glove,-190,378,-258,156,529,157,4,(-49,0,-28),12,.75)
piece(black,-102,545,-99,125,117,76,4,(-67,0,-32),12)
piece(orange,-97,556,-94,124,119,16,3,(-67,0,-32),12)
for i in range(4):
    piece(iron,-147-i*12,473-i*19,-136-i*10,141+i*3,134+i*3,18,3,(-67,0,-32),12)
piece(shell,-154,505,-90,83,32,94,12,(-67,0,-32))
piece(orange,-166,510,-80,57,29,39,8,(-67,0,-32))
piece(glove,-61,608,-57,96,129,89,27,(10,-12,-8),segments=3)
piece(black,-99,603,-47,28,102,64,12,(10,-12,-8),segments=2)
piece(iron,-111,602,-45,12,74,40,5,(10,-12,-8))
for i in range(4):
    y = 592+i*24
    piece(black,-8,y,-64,91,25,35,10,(0,-9,0),segments=2)
    piece(glove,49,y,-31,28,24,62,9,(0,12,0),segments=2)
    piece(iron,-92,y,-22,22,20,34,6,(0,19,0))
piece(glove,-63,639,1,39,109,39,14,(23,6,-8),segments=2)
piece(black,-58,675,16,41,52,40,12,(23,6,-8),segments=2)
piece(glove,64,378,-110,99,125,105,29,(4,12,0),segments=3)
piece(black,116,282,-188,129,120,268,9,(-52,-22,0),12)
save('pulse')

# Warden sentry. Front faces Blender -Y, exported +Z.
offset = Vector()
piece(black,0,0,0,645,588,435,130)
piece(iron,0,75,88,670,521,326,93)
piece(iron,0,48,-165,446,383,144,56)
piece(black,0,0,-260,251,214,77,21)
barrel(black,-234,417,237,sides=10,bevel=18)
barrel(steel,-340,337,52)
barrel(red,-369,313,12)
barrel(black,-380,290,29)
barrel(red,-404,246,43,bevel=15)
barrel(white,-428,121,13)
piece(black,0,-99,200,420,502,144,61,(-8,0,0))
piece(orange,0,-100,227,120,511,112,30,(-8,0,0))
for s in (-1,1):
    piece(black,s*353,22,31,270,200,95,26,(0,-s*8,0))
    piece(iron,s*233,-204,94,175,312,209,45,(6,s*25,0))
    piece(black,s*269,-258,83,96,253,135,23,(6,s*25,0))
    barrel(red,-382,41,21,s*279,65,8)
    piece(iron,s*271,149,270,49,239,342,20,(-32,s*19,0))
    piece(red,s*323,222,409,47,235,27,9,(-32,s*19,0))
    # Tilted lift nacelles, exhaust ports and segmented fins
    x = s*543
    piece(black,x,12,21,358,431,269,58,(0,-s*11,0),10)
    piece(iron,x,12,130,379,462,126,24,(0,-s*11,0),10)
    piece(black,x,12,189,312,385,28,6,(0,-s*11,0),10)
    piece(orange,x,1,89,396,474,56,10,(0,-s*11,0),10)
    for i in range(5):
        piece(iron,x, -103+i*56,205,198,27,30,8,(0,-s*11,0))
    piece(black,x+s*30,0,-114,286,306,84,16,(0,-s*11,0),12)
    piece(red,x+s*41,0,-171,256,277,42,6,(0,-s*11,0),12)
    piece(iron,x+s*50,0,-218,195,211,72,12,(0,-s*11,0),12,1.3)
    piece(white,x+s*57,0,-260,171,173,23,6,(0,-s*11,0),12)
    barrel(black,-135,117,409,s*224,-156,8)
    barrel(iron,-339,102,61,s*224,-156,8)
    barrel(red,-375,76,13,s*224,-156,8)
save('warden')
