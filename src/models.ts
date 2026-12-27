import {
  DataTexture,
  AdditiveBlending,
  Sprite,
  SpriteMaterial,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RepeatWrapping,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Shared linear albedo and height detail. UVs span one tile per twelve centimetres. */
function finishTile(woven: boolean) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 183;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const fiber = woven && ((x + y) % 5 < 2 || (x - y + size) % 6 < 2);
      const shade = (fiber ? 105 : 208) + random() * 45;
      data.fill(shade, index, index + 3);
      data[index + 3] = 255;
    }
  }
  if (!woven) {
    for (let i = 0; i < 310; i++) {
      const x = random() * size;
      const y = random() * size;
      const slope = random() * 2 - 1;
      const width = 1 + random() ** 6 * 27;
      for (let j = 0; j < width; j++) {
        const k =
          ((Math.floor(y + slope * j) & 255) * size +
            (Math.floor(x + j) & 255)) *
          4;
        data.fill(65 + random() * 147, k, k + 3);
      }
    }
  }
  const tile = new DataTexture(data, size, size);
  tile.magFilter = LinearFilter;
  tile.minFilter = LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.needsUpdate = true;
  return tile;
}

// A small, depth-tested optical halo keeps the sensor visible against sunlit sand.
function sensorHalo() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const d = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 32;
    data.set([255, 24, 4, Math.round(236 * Math.max(0, 1 - d) ** 2)], i * 4);
  }
  const map = new DataTexture(data, size, size);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  const glow = new Sprite(
    new SpriteMaterial({
      map,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  glow.position.set(0, 0, 0.45);
  glow.scale.setScalar(1.13);
  return glow;
}

export async function models(): Promise<{ gun: Group; drone: Group }> {
  const loader = new GLTFLoader();
  const [weapon, enemy] = await Promise.all(
    ["pulse", "warden"].map((name) => loader.loadAsync(`./models/${name}.glb`)),
  );
  const paint = finishTile(false);
  const fabric = finishTile(true);
  weapon.scene.traverse((child) => {
    if (!(child instanceof Mesh) || child.material.emissive.getHex()) return;
    const material = child.material;
    const woven = material.name === "Ballistic weave";
    material.map = material.bumpMap = woven ? fabric : paint;
    material.bumpScale = woven ? 0.0004 : 0.00015;
  });
  enemy.scene.traverse((child) => {
    if (child instanceof Mesh) child.castShadow = child.receiveShadow = true;
  });
  enemy.scene.add(sensorHalo());
  return { gun: weapon.scene, drone: enemy.scene };
}
