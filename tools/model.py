"""Original assets for Rift Signal. Run blender -b --factory-startup -P tools/model.py."""
from pathlib import Path
from math import radians, cos, sin, pi
import sys
import bpy
import bmesh
from mathutils import Euler, Vector

assert bpy.app.background, 'Use background mode with a fresh scene.'
out = Path(__file__).resolve().parents[1] / 'public' / 'models'
out.mkdir(exist_ok=True, parents=True)
bpy.ops.object.select_all(action='DESELECT')
materials = []
verts, faces, slots = [], [], []
smooth_faces = set()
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
iron = finish('Phosphate', '353b42', .62, .32)
steel = finish('Exposed alloy', '999388', .68, .31)
orange = finish('Rescue', 'b45124', .24, .39)
shell = finish('Ceramic', '303335', .42, .34)
glove = finish('Ballistic weave', '39352e', 0, .86)
cyan = finish('Capacitor', '45bed2', 0, .28, 1.1)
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
    for index in smooth_faces:
        mesh.polygons[index].use_smooth = True
    smooth_faces.clear()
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


def loft(mat, rings, fabric=False):
    """Closed cross sections along Y. Each row specifies center and radii."""
    start = len(verts)
    count = 40
    for j, (x,y,z,w,h) in enumerate(rings):
        for i in range(count):
            angle = i*2*pi/count
            ripple = 1+.025*sin(5*angle+j*.45) if fabric else 1
            drape = 3*sin(3*angle+j*.3) if fabric else 0
            v = Vector((x+w*ripple*cos(angle),y+drape,z+h*ripple*sin(angle)))
            verts.append(tuple((v+offset)*.001))
        if j:
            for i in range(count):
                a = start+(j-1)*count
                b = a+count
                k = (i+1)%count
                smooth_faces.add(len(faces))
                faces.append((a+i,b+i,b+k,a+k))
                slots.append(mat)
    faces.extend([tuple(range(start,start+count)),tuple(reversed(range(b,b+count)))])
    slots.extend([mat,mat])


# VX-24 receiver and shoulder plate
piece(black,0,321,-8,92,438,95,14)
loft(shell, [(0,79,7,45,42),(0,115,10,52,44),(0,164,12,54,44),
             (0,244,12,55,44),(0,277,10,52,43),(0,308,5,49,41)])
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
# Low forward blade stays below the projected sight aperture.
piece(black,0,886,33,16,20,10,3)

# Indexed upper rail, open reflex sight and battery meter
piece(iron,0,561,49,41,389,10,2)
for i in range(24):
    piece(black,0,366+i*16,56,52,11,9,2)
# Continuous reflex hood with a rolled outer edge and a recessed inner lip.
# Elliptical sides flatten toward the top and bottom of the aperture.
def hood():
    start = len(verts)
    count = 64
    profile = [(291,76,54), (292,78,56), (307,78,56), (309,76,54),
               (309,72,50), (307,71,49), (293,71,49), (291,72,50)]
    for y, w, h in profile:
        for i in range(count):
            t = i*2*pi/count
            x, z = cos(t), sin(t)
            v = Vector((w*x, y, 135+h*z*(1+.39*x*x)))
            verts.append(tuple((v+offset)*.001))
    for j in range(len(profile)):
        for i in range(count):
            a = start+j*count
            b = start+(j+1)%len(profile)*count
            k = (i+1)%count
            faces.append((a+i,b+i,b+k,a+k))
            slots.append(iron if j in (0,2,4) else black)


hood()
piece(black,0,301,68,105,105,31,10,segments=4)
piece(iron,0,299,77,96,36,14,5,segments=3)
for s in (-1,1):
    piece(black,s*50,291,71,30,30,23,2,(0,90,0),24)
    piece(iron,s*62,291,71,22,22,4,1,(0,90,0),16)
    barrel(steel,250,7,5,s*40,68,12)
    barrel(black,247,4,2,s*40,68,6,0)
piece(black,0,244,56,76,56,36,9,(-22,0,0),segments=4)
for i in range(6):
    piece(cyan if i else orange,-20+i*8,216,64,5,3,5,.5,(-22,0,0))
# Rounded sliding cover and inset grip.
loft(black, [(0,80,39,27,14),(0,99,40,33,19),(0,114,40,36,22),(0,204,40,37,24),(0,225,40,32,19)])
for i in range(5):
    barrel(iron,123+i*17,51,8,z=40,sides=32,bevel=2)
for side in (-1,1):
    barrel(iron,177,12,129,x=side*39,z=40,sides=16)
    barrel(black,160,14,22,x=side*39,z=40,sides=16)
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
# Overlapping tapered fabric folds flow from elbow to palm.
sleeve = []
for y,r in [(180,90),(345,84),(375,77),(392,81),(401,82),(413,74),
            (430,76),(441,70),(458,73),(465,67),(476,69),(491,61),
            (506,60),(525,55),(550,52),(576,49),(604,45)]:
    sleeve.append((-80-.61*(576-y), y, -67-.64*(576-y), r*.93, r*1.08))
loft(glove, sleeve, True)
# Raised double seam follows the fabric, with a reinforced wrist panel.
for shift in (10,17):
    loft(black, [(x+shift,y,z+h-2,2,3) for x,y,z,w,h in sleeve[:14]])
for start,end in ((2,6),(6,10),(10,13)):
    loft(glove, [(x-19,y,z+h-8,23,10) for x,y,z,w,h in sleeve[start:end+1]])
loft(black,[(-105,548,-45,16,13),(-103,565,-29,19,14),
            (-100,581,-20,18,12),(-99,591,-19,12,8)])
for y in (492,500,508,516,524):
    barrel(black,y,133-(y-492)*.48,10,-80-.61*(576-y),-67-.64*(576-y),32,2)
loft(glove,[(-96,540,-90,46,51),(-84,568,-69,49,53),(-72,593,-56,45,54),
            (-63,636,-49,41,51),(-51,672,-46,34,37)],True)
for i in range(4):
    y = 590+i*24
    piece(black,-8,y,-64,91,25,35,10,(0,-9,0),segments=3)
    piece(glove,49,y,-31,28,24,62,9,(0,12,0),segments=3)
    barrel(black,y,34,22,-88+i*4,-29,20,5)
loft(glove,[(-89,561,-42,19,15),(-88,588,-16,26,27),(-75,618,0,23,23),
            (-63,645,3,21,20),(-59,666,4,18,17),(-57,678,2,12,12),(-56,683,0,4,5)])
piece(glove,64,378,-110,99,125,105,29,(4,12,0),segments=3)
piece(black,116,282,-188,129,120,268,9,(-52,-22,0),12)
save('pulse')

# Warden sentry. Front faces Blender -Y, exported +Z.
offset = Vector()
iron = finish('Warden phosphate', '49515c', .55, .37)
orange = finish('Warden rescue', 'ed5114', .24, .39)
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
if '--weapon-only' not in sys.argv:
    save('warden')
