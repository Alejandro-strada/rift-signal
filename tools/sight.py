"""Extract the holographic assembly from the pinned optics.glb in ASSETS.md."""
import json
from pathlib import Path
import struct
import sys

raw = Path(sys.argv[1]).read_bytes()
size = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20+size])
source = raw[28+size:]
assert doc['nodes'][4]['name'] == 'HoloOptic'
doc['nodes'] = doc['nodes'][:5]
doc['scenes'] = [{'nodes':[4]}]
doc['meshes'] = doc['meshes'][:1]
doc['textures'] = doc['textures'][:6]
doc['images'] = doc['images'][:6]
doc['materials'] = doc['materials'][:2]
accessors, views, data = [], [], bytearray()
lookup = {}
def remap(element):
    key = element['bufferView']
    if key not in lookup:
        view = doc['bufferViews'][key]
        block = view if view['buffer']==0 else view['extensions']['EXT_meshopt_compression']
        start = block['byteOffset']
        block['byteOffset'] = len(data)
        data.extend(source[start:start+block['byteLength']])
        data.extend(bytes(-len(data)%4))
        lookup[key] = len(views)
        views.append(view)
    element['bufferView'] = lookup[key]
def accessor(index):
    item = doc['accessors'][index]
    remap(item)
    accessors.append(item)
    return len(accessors)-1
for image in doc['images']:
    remap(image)
for part in doc['meshes'][0]['primitives']:
    part['indices'] = accessor(part['indices'])
    part['attributes'] = {k:accessor(i) for k,i in part['attributes'].items()}
doc['accessors'], doc['bufferViews'] = accessors, views
doc['buffers'][0]['byteLength'] = len(data)
text = json.dumps(doc,separators=(',',':')).encode()
text += b' '*(-len(text)%4)
Path('public/models/holo.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(text)+len(data),len(text),b'JSON')+text+struct.pack('<I4s',len(data),b'BIN\0')+data)
