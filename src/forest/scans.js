import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();

// Photo-scanned color is sRGB. Normal and roughness maps contain linear data.
export function scannedSurface(asset, { repeat = [1, 1], tint = '#ffffff', relief = 0.65 } = {}) {
  const maps = {};
  for (const [channel, suffix] of [['map', 'color'], ['normalMap', 'normal'], ['roughnessMap', 'rough']]) {
    const key = [asset, suffix, ...repeat].join('/');
    if (!cache.has(key)) {
      const texture = loader.load('/textures/' + asset + '-' + suffix + '.webp');
      texture.colorSpace = channel === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(...repeat);
      texture.anisotropy = 8;
      cache.set(key, texture);
    }
    maps[channel] = cache.get(key);
  }
  return new THREE.MeshStandardMaterial({
    ...maps, color: tint, normalScale: new THREE.Vector2(relief, relief), roughness: 1
  });
}
