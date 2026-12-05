import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// 托盘使用真实刚体；装箱轮廓由共享的关卡物品库提供。
const SPECS = {
  cake: { size: [1.70, .69, 1.70], mass: .65, pos: [-1.08, .70, .35], color: 0xe8b895 },
  gift: { size: [1.53, 1.00, 1.53], mass: .75, pos: [1.07, 1.05, .20], color: 0x84a18e },
  shoes: { size: [1.82, .55, .88], mass: .45, pos: [.03, 2.10, .77], color: 0xc38361 },
  umbrella: { size: [3.85, .34, .40], mass: .30, pos: [0, 2.80, -.42], color: 0x436a76 },
  books: { size: [1.73, .48, .82], mass: .5, pos: [-2.5, .45, .70], color: 0x9b6b57 },
  camera: { size: [.84, .64, .89], mass: .35, pos: [-.64, .45, .70], color: 0xb7bdad },
  blocks: { size: [1.80, .53, 1.80], mass: .5, pos: [2.25, .6, -.88], color: 0xdcb273 },
  thermos: { size: [2.82, .84, .84], mass: .55, pos: [-1.6, .65, 1.25], color: 0x628c7c },
  lamp: { size: [2.76, .58, 1.80], mass: .48, pos: [2.1, .65, -.75], color: 0xd6c18b },
  blocksRose: { size: [1.80, .53, 1.80], mass: .5, pos: [0, .7, 0], color: 0xcb8d85 },
  tea: { size: [.89, .65, .89], mass: .26, pos: [0, .5, 0], color: 0x8fa487 },
  cup: { size: [.89, .58, .89], mass: .25, pos: [1, .5, 0], color: 0xc18c72 }
};
const START_LAYOUTS = {
  1: { cake: [-2.40, .50, -.65], gift: [.10, .65, -.65], shoes: [2.45, .45, 1.02], umbrella: [-1.10, .30, 1.65] },
  2: { cake: [-2.60, .50, -.91], gift: [-.28, .65, -.91], blocks: [2.25, .45, -.88], books: [-2.50, .40, .65], camera: [-.66, .45, .68], shoes: [2.27, .45, .92], umbrella: [-1.42, .30, 1.82] },
  3: { cake: [-2.82, .50, -.95], blocks: [-.62, .45, -.95], lamp: [2.15, .45, -.95], thermos: [-2.1, .55, 1.48], shoes: [1.0, .43, 1.5], books: [-2.48, .40, .58], camera: [.30, .45, .62] }
};
const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: 0, ...extra });
const cream = material(0xfff4d9);
const ribbon = material(0xe7d3a1, { roughness: .55 });
function rounded(parent, size, pos, mat, radius = .06) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, Math.min(radius, ...size.map(v => v / 2))), mat);
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function labelTexture(title, subtitle) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 192;
  const c = canvas.getContext('2d');
  c.fillStyle = '#faf2db'; c.fillRect(0, 0, 512, 192);
  c.fillStyle = '#7d765f'; c.font = '600 38px sans-serif'; c.fillText(title, 30, 60);
  c.font = '18px sans-serif'; c.fillText(subtitle, 30, 96);
  for (let x = 32; x < 220; x += 5) c.fillRect(x, 124, x % 3 ? 2 : 3, 36);
  c.font = '16px sans-serif'; c.fillText('PACK WITH CARE', 260, 151);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function createModel(id) {
  const group = new THREE.Group(); group.userData.pieceId = id;
  if (id === 'cake') {
    const carton = material(0xe5b78e);
    rounded(group, [1.70, .14, 1.70], [0, -.20, 0], carton);
    rounded(group, [1.53, .27, 1.53], [0, -.025, 0], material(0xebd6ac), .11);
    rounded(group, [1.57, .13, 1.57], [0, .16, 0], cream, .10);
    for (let i = 0; i < 20; i++) {
      const edge = i % 4, along = (Math.floor(i / 4) - 2) * .27;
      const x = edge === 0 ? -.65 : edge === 1 ? .65 : along;
      const z = edge === 2 ? -.65 : edge === 3 ? .65 : along;
      const pip = new THREE.Mesh(new THREE.SphereGeometry(.085, 8, 6), cream);
      pip.position.set(x, .23, z); pip.scale.y = .60; pip.castShadow = true; group.add(pip);
    }
    for (const [x, z] of [[-.40, -.34], [.36, -.34], [0, .32]]) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(.165, 12, 10), material(0xbb4d3f));
      fruit.position.set(x, .32, z); fruit.scale.set(.85, 1.10, .85); fruit.castShadow = true; group.add(fruit);
      for (let n = 0; n < 5; n++) {
        const a = n * Math.PI * 2 / 5;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), material(0x6d8660));
        leaf.scale.set(.55, .20, 1.4); leaf.position.set(x + Math.sin(a) * .045, .49, z + Math.cos(a) * .045); leaf.rotation.y = a; group.add(leaf);
      }
      for (let n = 0; n < 7; n++) {
        const a = n * 2.4;
        const seed = new THREE.Mesh(new THREE.SphereGeometry(.012, 4, 4), material(0xf4ce8b));
        seed.position.set(x + .12 * Math.sin(a), .30 + (n % 3) * .045, z + .12 * Math.cos(a)); group.add(seed);
      }
    }
    for (const x of [-.81, .81]) rounded(group, [.07, .23, 1.7], [x, -.12, 0], carton, .025);
  } else if (id === 'gift') {
    const paper = material(0x8da697);
    rounded(group, [1.48, .79, 1.48], [0, -.035, 0], paper, .075);
    rounded(group, [1.53, .12, 1.53], [0, .36, 0], material(0x9ab09f), .05);
    rounded(group, [.19, .026, 1.56], [0, .43, 0], ribbon, .012);
    rounded(group, [1.56, .03, .19], [0, .43, 0], ribbon, .012);
    for (const z of [-.747, .747]) rounded(group, [.19, .79, .018], [0, -.035, z], ribbon, .008);
    for (const x of [-.747, .747]) rounded(group, [.018, .79, .19], [x, -.035, 0], ribbon, .008);
    for (const side of [-1, 1]) {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(.19, .04, 7, 20), ribbon);
      bow.position.set(side * .18, .49, 0); bow.rotation.x = Math.PI / 2.4; bow.scale.set(1.15, .70, 1); bow.castShadow = true; group.add(bow);
    }
    rounded(group, [.13, .12, .13], [0, .48, 0], ribbon);
    const tag = rounded(group, [.34, .012, .42], [.43, .444, .32], new THREE.MeshStandardMaterial({ map: labelTexture('FOR YOU', 'a little happiness'), roughness: .9 }), .02);
    tag.rotation.y = -.15;
  } else if (id === 'shoes') {
    rounded(group, [1.76, .43, .83], [0, -.045, 0], material(0xb67454));
    rounded(group, [1.82, .14, .88], [0, .205, 0], material(0xcd9873), .04);
    rounded(group, [1.79, .025, .85], [0, .115, 0], material(0x9f674c), .01);
    const labelMat = new THREE.MeshStandardMaterial({ map: labelTexture('EVERYDAY', 'No. 001 / made for a slow day'), roughness: .9 });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.85, .30), labelMat);
    label.position.set(-.15, -.035, .425); group.add(label);
    const topLabel = new THREE.Mesh(new THREE.PlaneGeometry(.63, .24), labelMat);
    topLabel.rotation.x = -Math.PI / 2; topLabel.position.set(.10, .277, 0); group.add(topLabel);
  } else if (id === 'books') {
    const pages = material(0xf4e8cc), terracotta = material(0xba7c60), blue = material(0x77969a);
    for (const [y, color, shift] of [[-.12, blue, -.04], [.11, terracotta, .04]]) {
      rounded(group, [1.64, .16, .73], [shift, y, 0], pages, .025);
      for (const dy of [-.095, .095]) rounded(group, [1.73, .035, .82], [shift, y + dy, 0], color, .025);
      rounded(group, [1.73, .21, .075], [shift, y, -.37], color, .025);
      for (const line of [-.045, 0, .045]) rounded(group, [1.5, .006, .012], [shift, y + line, .372], material(0xd1c4a4), .002);
    }
    const title = new THREE.Mesh(new THREE.PlaneGeometry(.79, .37), new THREE.MeshStandardMaterial({ map: labelTexture('WEEKEND', 'a little adventure'), roughness: .9 }));
    title.rotation.x = -Math.PI / 2; title.position.set(.03, .226, -.02); group.add(title);
    rounded(group, [.10, .018, .22], [.56, .233, .26], material(0xd8bc80), .005);
  } else if (id === 'camera') {
    const ivory = material(0xd9dbc9), dark = material(0x4d635c);
    rounded(group, [.82, .45, .54], [0, -.015, -.07], ivory, .07);
    rounded(group, [.83, .11, .55], [0, .235, -.07], material(0xb7bda9), .04);
    for (const x of [-.265, .265]) rounded(group, [.17, .29, .02], [x, -.04, .21], dark, .025);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.235, .235, .27, 24), dark);
    lens.rotation.x = Math.PI / 2; lens.position.set(0, -.02, .30); lens.castShadow = true; group.add(lens);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(.167, .167, .022, 24), material(0x6a969d, { metalness: .25, roughness: .25 }));
    glass.rotation.x = Math.PI / 2; glass.position.set(0, -.02, .447); group.add(glass);
    const shutter = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .035, 12), material(0xd3ab67));
    shutter.position.set(.255, .312, -.06); group.add(shutter);
    rounded(group, [.20, .09, .11], [-.10, .30, -.15], dark, .02);
    rounded(group, [.20, .10, .018], [-.22, .105, .21], cream, .02);
    const screen = rounded(group, [.45, .245, .015], [-.05, -.01, -.35], dark, .025);
    rounded(group, [.33, .16, .018], [screen.position.x, .0, -.361], material(0x91abb0), .02);
  } else if (id === 'blocks' || id === 'blocksRose') {
    const rose = id === 'blocksRose';
    const wood = material(rose ? 0xe3b0a2 : 0xd7ae76), red = material(rose ? 0xc3827b : 0xbd765b), blue = material(rose ? 0xd79a91 : 0x7d9d9a);
    for (const [x, z, color] of [[-.45, -.45, wood], [-.45, .45, red], [.45, .45, blue]]) {
      rounded(group, [.90, .44, .90], [x, 0, z], color, .055);
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .075, 16), color);
      stud.position.set(x, .255, z); stud.castShadow = true; group.add(stud);
      rounded(group, [.54, .02, .035], [x, -.231, z], wood, .008);
    }
  } else if (id === 'tea' || id === 'cup') {
    // 方形垫盒明确表示一格占位，圆形外观不会暗示可以挤进半格。
    rounded(group, [.89, .065, .89], [0, -.27, 0], material(0xe1d3b0), .045);
    if (id === 'tea') {
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(.345, .345, .48, 24), material(0x78917b));
      tin.castShadow = true; tin.position.y = .015; group.add(tin);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(.365, .365, .075, 24), material(0xa4b795));
      lid.position.y = .292; lid.castShadow = true; group.add(lid);
      const leaf = rounded(group, [.105, .012, .28], [0, .337, 0], material(0x698563), .04); leaf.rotation.y = .5;
    } else {
      const pottery = material(0xc58d73);
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(.30, .27, .45, 24), pottery);
      shell.position.set(-.06, -.015, 0); shell.castShadow = true; group.add(shell);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.281, .035, 8, 28), material(0xefddba));
      rim.rotation.x = Math.PI / 2; rim.position.set(-.06, .215, 0); group.add(rim);
      const drink = new THREE.Mesh(new THREE.CylinderGeometry(.252, .252, .012, 24), material(0x956c4d));
      drink.position.set(-.06, .197, 0); group.add(drink);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(.139, .043, 8, 24), pottery);
      handle.rotation.y = Math.PI / 2; handle.position.set(.265, .045, 0); handle.castShadow = true; group.add(handle);
    }
  } else if (id === 'thermos') {
    const green = material(0x638c7d), pale = material(0xaec7b5), capMat = material(0xcfbc98);
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(.395, .395, 2.31, 28), green);
    shell.rotation.z = Math.PI / 2; shell.position.x = -.09; shell.castShadow = true; group.add(shell);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.41, .41, .39, 28), capMat);
    cap.rotation.z = Math.PI / 2; cap.position.x = 1.205; cap.castShadow = true; group.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.40, .40, .13, 28), material(0x3d665c));
    base.rotation.z = Math.PI / 2; base.position.x = -1.345; base.castShadow = true; group.add(base);
    for (const x of [-.85, .48]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(.399, .045, 7, 28), material(0xc5ad87));
      band.rotation.y = Math.PI / 2; band.position.x = x; band.castShadow = true; group.add(band);
    }
    for (const x of [1.12, 1.23, 1.34]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.407, .012, 5, 28), material(0xae9c7c));
      rim.rotation.y = Math.PI / 2; rim.position.x = x; group.add(rim);
    }
    rounded(group, [1.05, .025, .07], [-.22, .385, -.1], pale, .012);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.47, .29), new THREE.MeshStandardMaterial({ map: labelTexture('OUTSIDE', 'take a little break'), roughness: .85 }));
    label.rotation.x = -Math.PI / 2; label.position.set(-.20, .407, .015); group.add(label);
  } else if (id === 'lamp') {
    const frame = material(0x8b7959), sage = material(0x829578), glass = material(0xffedb8, { emissive: 0xe2bf75, emissiveIntensity: .16 });
    rounded(group, [.84, .43, .92], [0, -.035, .44], sage, .09);
    rounded(group, [.62, .04, .69], [0, .205, .48], material(0xc1c9a5), .07);
    rounded(group, [2.76, .48, .90], [0, 0, -.45], frame, .10);
    rounded(group, [2.55, .09, .73], [0, .25, -.45], material(0xdac28a), .07);
    rounded(group, [2.35, .055, .51], [0, .307, -.45], glass, .055);
    for (const x of [-.40, .40]) rounded(group, [.025, .015, .51], [x, .342, -.45], material(0xe0c78a), .006);
    const switchBase = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .035, 18), cream);
    switchBase.position.set(0, .249, .35); group.add(switchBase);
    const switchMark = new THREE.Mesh(new THREE.TorusGeometry(.052, .008, 5, 16), sage);
    switchMark.rotation.x = -Math.PI / 2; switchMark.position.set(0, .269, .35); group.add(switchMark);
    rounded(group, [.018, .012, .067], [0, .28, .321], sage, .004);
    rounded(group, [.27, .025, .065], [0, .24, .68], material(0x809272), .02);
  } else if (id === 'umbrella') {
    const cloth = material(0x496f7c, { roughness: .90 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.11, .17, 3.10, 10), cloth);
    shaft.rotation.z = Math.PI / 2; shaft.position.x = .04; shaft.castShadow = true; group.add(shaft);
    for (let n = 0; n < 6; n++) {
      const a = n * Math.PI / 3;
      rounded(group, [2.77, .012, .012], [.08, Math.sin(a) * .142, Math.cos(a) * .142], material(0x648592), .004);
    }
    for (const x of [-.72, .63]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.174, .174, .10, 12), material(0xa8b4a2));
      band.rotation.z = Math.PI / 2; band.position.x = x; band.castShadow = true; group.add(band);
    }
    rounded(group, [.26, .075, .075], [1.68, 0, 0], material(0xb6bba8), .03);
    const hookPoints = [[-1.51, 0, 0], [-1.75, 0, 0], [-1.86, 0, .11], [-1.78, 0, .24], [-1.65, 0, .20]];
    const hook = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPoints.map(p => new THREE.Vector3(...p))), 18, .055, 8, false), material(0xb99b70, { roughness: .55 }));
    hook.castShadow = true; group.add(hook);
  }
  group.traverse(mesh => { if (mesh.isMesh) mesh.userData.pieceId = id; });
  return group;
}
function disposeModel(group) {
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of materials) if (mat !== cream && mat !== ribbon) { mat.map?.dispose(); mat.dispose(); }
  });
}

function create({ container, reducedMotion = false, quality = 'standard', storageId = 1, storageRevision = 1, onFrame, onError }) {
  let renderQuality = quality === 'smooth' ? 'smooth' : 'standard';
  const pixelRatio = () => renderQuality === 'smooth' ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
  const store = window.ParcelStorage.createStore({ getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
  const orderStorageKey = window.ParcelStorage.physicalKey;
  let orderId = storageId;
  let storageKey = orderStorageKey(storageId, storageRevision);
  const canvas = document.createElement('canvas'); canvas.className = 'pile-canvas'; canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); }
  catch (error) { return null; }
  renderer.setPixelRatio(pixelRatio());
  renderer.shadowMap.enabled = renderQuality !== 'smooth'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  container.prepend(canvas); container.classList.add('pile-3d');
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-4.9, 4.9, 3, -3, .1, 60);
  camera.position.set(0, 14, 7); camera.lookAt(0, .55, 0);
  scene.add(new THREE.HemisphereLight(0xfff8e8, 0x6d7e6c, 1.8));
  const sunlight = new THREE.DirectionalLight(0xfff4d9, 2.5); sunlight.position.set(-4, 9, 5);
  sunlight.castShadow = true; sunlight.shadow.mapSize.set(1024, 1024); sunlight.shadow.camera.left = -6; sunlight.shadow.camera.right = 6;
  sunlight.shadow.camera.top = 6; sunlight.shadow.camera.bottom = -6; sunlight.shadow.normalBias = .025; sunlight.shadow.bias = -.00035; sunlight.shadow.radius = 3;
  scene.add(sunlight);
  const fill = new THREE.DirectionalLight(0xe3efee, .65); fill.position.set(5, 4, -4); scene.add(fill);
  const tray = new THREE.Group();
  rounded(tray, [8.18, .22, 4.40], [0, -.24, 0], material(0x9eaf8c), .10);
  rounded(tray, [7.96, .14, 4.18], [0, -.10, 0], material(0xe5e5cb), .07);
  const rim = material(0x8c9e77);
  for (const x of [-4.0, 4.0]) rounded(tray, [.18, .28, 4.34], [x, .02, 0], rim, .08);
  for (const z of [-2.1, 2.1]) rounded(tray, [8.12, .28, .18], [0, .02, z], rim, .08);
  scene.add(tray);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.ShadowMaterial({ opacity: .14 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.37; floor.receiveShadow = true; scene.add(floor);
  const selection = new THREE.Mesh(new THREE.TorusGeometry(.62, .016, 6, 48), material(0x748c62));
  selection.rotation.x = Math.PI / 2; selection.visible = false; scene.add(selection);
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -17, 0), allowSleep: true });
  world.solver.iterations = 14;
  const bodyMat = new CANNON.Material('parcel');
  world.addContactMaterial(new CANNON.ContactMaterial(bodyMat, bodyMat, { friction: .52, restitution: .16, contactEquationStiffness: 1e7, contactEquationRelaxation: 4 }));
  const boundary = (size, pos) => { const body = new CANNON.Body({ mass: 0, material: bodyMat }); body.addShape(new CANNON.Box(new CANNON.Vec3(...size.map(x => x / 2)))); body.position.set(...pos); world.addBody(body); };
  boundary([8.4, .4, 4.6], [0, -.25, 0]);
  for (const x of [-4.16, 4.16]) boundary([.24, 5.5, 4.8], [x, 2.5, 0]);
  for (const z of [-2.25, 2.25]) boundary([8.6, 5.5, .24], [0, 2.5, z]);
  const records = new Map(); const raycaster = new THREE.Raycaster(); const pointer = new THREE.Vector2();
  // 装箱图和拖放预览使用同一模型的俯视画面。
  const packingImages = new Map();
  const imageScene = new THREE.Scene();
  imageScene.add(new THREE.HemisphereLight(0xfff8e8, 0x6d7e6c, 1.8));
  const imageLight = new THREE.DirectionalLight(0xfff4d9, 2.5); imageLight.position.set(-4, 9, 5); imageScene.add(imageLight);
  const imageCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 30);
  imageCamera.position.set(0, 10, 0); imageCamera.up.set(0, 0, -1); imageCamera.lookAt(0, 0, 0);
  function packingImage(id) {
    if (packingImages.has(id)) return packingImages.get(id);
    const [w, h] = window.ParcelPuzzle.CATALOG[id].shape; const model = createModel(id); imageScene.add(model);
    imageCamera.left = -w / 2; imageCamera.right = w / 2; imageCamera.top = h / 2; imageCamera.bottom = -h / 2; imageCamera.updateProjectionMatrix();
    renderer.setPixelRatio(1); renderer.setSize(w * 144, h * 144, false);
    renderer.render(imageScene, imageCamera);
    const url = renderer.domElement.toDataURL('image/png'); packingImages.set(id, url);
    imageScene.remove(model); disposeModel(model);
    renderer.setPixelRatio(pixelRatio());
    if (width && height) renderer.setSize(width, height, false);
    dirty = true; return url;
  }
  let frame = 0, previousTime = 0, paused = false, selected = null, held = null, dirty = true, lastSaved = 0, collisionCount = 0, disposed = false;
  let shakeCount = 0, framesRendered = 0, physicsSteps = 0, width = 0, height = 0, settling = false;
  let saved = {};
  function readPhysical() {
    saved = {};
    try { const parsed = store.readJson(storageKey); if (parsed?.version === 1) saved = parsed.items || {}; } catch (_) { /* 保存失败由主界面提示。 */ }
  }
  readPhysical();
  function savePhysical() {
    if (held) return;
    const items = {};
    for (const [id, r] of records) items[id] = { position: r.body.position.toArray(), quaternion: r.body.quaternion.toArray(), rot: r.rot };
    try { store.writeJson(storageKey, { version: 1, items }); } catch (_) { /* 装箱存档独立保存。 */ }
  }
  function validSaved(data) {
    return data && Array.isArray(data.position) && data.position.length === 3 && data.position.every(Number.isFinite) && Math.abs(data.position[0]) < 3.8 && Math.abs(data.position[2]) < 2.1 && data.position[1] > -.1 && data.position[1] < 3.8 && Array.isArray(data.quaternion) && data.quaternion.length === 4 && data.quaternion.every(Number.isFinite) && Math.abs(data.quaternion.reduce((s, v) => s + v * v, 0) - 1) < .05;
  }
  function startPositions(pieces) {
    const preset = START_LAYOUTS[orderId];
    if (preset && pieces.every(piece => piece.id === window.ParcelPuzzle.type(piece) && preset[piece.id])) return new Map(pieces.map(piece => [piece.id, { pos: preset[piece.id], turn: piece.rot }]));
    const footprints = pieces.map(piece => {
      const [x, , z] = SPECS[window.ParcelPuzzle.type(piece)].size.map(value => value * 1.12);
      // 物理姿态可横放长伞，装箱朝向仍单独保留；长件不强行竖塞进浅盘。
      const turn = piece.rot % 2 && x > 3.90 ? 0 : piece.rot;
      return { id: piece.id, turn, w: turn % 2 ? z : x, h: turn % 2 ? x : z };
    });
    // 同类多个实例也使用各自的位置；初始最多两层，托盘物理边界不变。
    let slots;
    try { slots = window.ParcelTrayLayout.arrange(footprints, 7.96, 4.06, { padding: .08, gap: .10 }); }
    catch (error) {
      // 托盘内姿态和装箱朝向独立；密集组合转成平放姿态，保留原装箱方向。
      for (const shape of footprints) { const piece = pieces.find(p => p.id === shape.id), [x, , z] = SPECS[window.ParcelPuzzle.type(piece)].size.map(v => v * 1.12); shape.w = x; shape.h = z; shape.turn = 0; }
      slots = window.ParcelTrayLayout.arrange(footprints, 7.96, 4.06, { padding: .08, gap: .10 });
    }
    return new Map(slots.map(slot => {
      const piece = pieces.find(item => item.id === slot.id);
      const height = SPECS[window.ParcelPuzzle.type(piece)].size[1] * 1.12;
      return [slot.id, { pos: [slot.x + slot.w / 2 - 3.98, .13 + height / 2 + slot.layer * 1.25, slot.y + slot.h / 2 - 2.03], turn: footprints.find(item => item.id === slot.id).turn }];
    }));
  }
  function add(piece, startPosition) {
    const type = window.ParcelPuzzle.type(piece);
    const sourceSpec = SPECS[type];
    const spec = { ...sourceSpec, pos: startPosition?.pos || sourceSpec.pos, size: sourceSpec.size.map(v => v * 1.12) };
    const mesh = createModel(type); mesh.scale.setScalar(1.12);
    mesh.userData.pieceId = piece.id; mesh.traverse(child => { if (child.isMesh) child.userData.pieceId = piece.id; });
    scene.add(mesh);
    const body = new CANNON.Body({ mass: spec.mass, material: bodyMat, linearDamping: .28, angularDamping: .38, sleepSpeedLimit: .30, sleepTimeLimit: .8 });
    if (type === 'blocks' || type === 'blocksRose') {
      // L形由三块实体组成，缺口在物理托盘里也真实存在。
      for (const [x, z] of [[-.45, -.45], [-.45, .45], [.45, .45]]) body.addShape(new CANNON.Box(new CANNON.Vec3(.45 * 1.12, .265 * 1.12, .45 * 1.12)), new CANNON.Vec3(x * 1.12, 0, z * 1.12));
    } else if (type === 'lamp') {
      // 四个复合碰撞块保留T形两侧缺口，与模型及格子轮廓一致。
      for (const [x, z] of [[-.92, -.45], [0, -.45], [.92, -.45], [0, .45]]) body.addShape(new CANNON.Box(new CANNON.Vec3(.46 * 1.12, .29 * 1.12, .45 * 1.12)), new CANNON.Vec3(x * 1.12, 0, z * 1.12));
    } else body.addShape(new CANNON.Box(new CANNON.Vec3(...spec.size.map(n => n / 2))));
    const data = saved[piece.id]; delete saved[piece.id];
    if (validSaved(data) && data.rot === piece.rot) { body.position.set(...data.position); body.quaternion.set(...data.quaternion); }
    else { body.position.set(...spec.pos); body.quaternion.setFromEuler(0, -(startPosition?.turn ?? piece.rot) * Math.PI / 2 + (type === 'gift' ? -.035 : .015), 0, 'XYZ'); }
    body.addEventListener('collide', () => { collisionCount++; }); world.addBody(body);
    records.set(piece.id, { mesh, body, rot: piece.rot, spec, box: new THREE.Box3() });
  }
  function setRay(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  }
  function pick(clientX, clientY) {
    setRay(clientX, clientY);
    const hit = raycaster.intersectObjects([...records.values()].filter(r => r.mesh.visible).map(r => r.mesh), true)[0];
    return hit ? { id: hit.object.userData.pieceId, point: hit.point } : null;
  }
  function screenPoint(clientX, clientY, y = .7) {
    setRay(clientX, clientY);
    return raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
  }
  const worldBack = new THREE.Vector3(0, 0, 1);
  const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  function containRecord(r) {
    const b = r.body;
    r.mesh.position.copy(b.position); r.mesh.quaternion.copy(b.quaternion); r.mesh.updateMatrixWorld(true);
    r.box.setFromObject(r.mesh);
    // 长件的装箱朝向独立保留，浅盘里放不下的竖向姿态平放回来。
    if (r.box.max.z - r.box.min.z > 4.02 || r.box.max.x - r.box.min.x > 7.72) {
      b.quaternion.setFromEuler(0, 0, 0); b.angularVelocity.setZero();
      r.mesh.quaternion.copy(b.quaternion); r.mesh.updateMatrixWorld(true); r.box.setFromObject(r.mesh);
    }
    let dx = Math.max(0, -3.86 - r.box.min.x) - Math.max(0, r.box.max.x - 3.86);
    let dz = Math.max(0, -2.01 - r.box.min.z) - Math.max(0, r.box.max.z - 2.01);
    // 底板碰撞面在 -.05；留出模型装饰与碰撞体的微小差异，避免每帧抬高后又落下。
    let dy = Math.max(0, -.08 - r.box.min.y);
    b.position.x += dx; b.position.y += dy; b.position.z += dz;
    r.box.translate(new THREE.Vector3(dx, dy, dz));
    // 堆叠和举起都会改变投影高度，再把完整轮廓留在画布的安全边距内。
    const margin = Math.max(.06, (camera.top - camera.bottom) * 7 / Math.max(1, height));
    let low = Infinity, high = -Infinity;
    for (const x of [r.box.min.x, r.box.max.x]) for (const y of [r.box.min.y, r.box.max.y]) for (const z of [r.box.min.z, r.box.max.z]) {
      const value = new THREE.Vector3(x, y, z).sub(camera.position).dot(cameraUp);
      low = Math.min(low, value); high = Math.max(high, value);
    }
    const shift = Math.max(0, camera.bottom + margin - low) - Math.max(0, high - camera.top + margin);
    if (shift) {
      const projectedZ = worldBack.dot(cameraUp);
      const nextZ = Math.max(b.position.z - 2.01 - r.box.min.z, Math.min(b.position.z + 2.01 - r.box.max.z, b.position.z + shift / projectedZ));
      const zShift = nextZ - b.position.z; b.position.z = nextZ; dz += zShift;
      const remaining = shift - zShift * projectedZ;
      if (remaining < 0) { const yShift = Math.max(-Math.max(0, r.box.min.y + .08), remaining / cameraUp.y); b.position.y += yShift; dy += yShift; }
    }
    if (dx || dy || dz || shift) {
      if (dx) b.velocity.x = 0;
      if (dy) b.velocity.y = 0;
      if (dz || shift) b.velocity.z = 0;
      b.aabbNeedsUpdate = true;
    }
  }
  function syncMeshes() {
    const rect = canvas.getBoundingClientRect(); const layouts = [];
    for (const [id, r] of records) {
      r.mesh.position.copy(r.body.position); r.mesh.quaternion.copy(r.body.quaternion); r.mesh.updateMatrixWorld(true);
      r.box.setFromObject(r.mesh);
      const min = [Infinity, Infinity], max = [-Infinity, -Infinity];
      for (const x of [r.box.min.x, r.box.max.x]) for (const y of [r.box.min.y, r.box.max.y]) for (const z of [r.box.min.z, r.box.max.z]) {
        const p = new THREE.Vector3(x, y, z).project(camera); const sx = (p.x + 1) * width / 2, sy = (1 - p.y) * height / 2;
        min[0] = Math.min(min[0], sx); min[1] = Math.min(min[1], sy); max[0] = Math.max(max[0], sx); max[1] = Math.max(max[1], sy);
      }
      layouts.push({ id, x: min[0], y: min[1], w: max[0] - min[0], h: max[1] - min[1], visible: r.mesh.visible, clientX: rect.left + (min[0] + max[0]) / 2, clientY: rect.top + (min[1] + max[1]) / 2 });
    }
    const r = records.get(selected);
    selection.visible = !!r && r.mesh.visible && !held;
    if (selection.visible) {
      selection.position.set((r.box.min.x + r.box.max.x) / 2, .018, (r.box.min.z + r.box.max.z) / 2);
      selection.scale.set(Math.min(r.box.max.x - r.box.min.x, 3.86 * 2 - 2 * Math.abs(selection.position.x)) / 1.25, Math.min(r.box.max.z - r.box.min.z, 4.02 - 2 * Math.abs(selection.position.z)) / 1.25, 1);
    }
    onFrame?.(layouts);
  }
  function requestFrame() { dirty = true; if (!disposed && !frame && !document.hidden) frame = requestAnimationFrame(tick); }
  function tick(time) {
    frame = 0;
    if (disposed || document.hidden || paused || !width || !height) { previousTime = 0; return; }
    const dt = previousTime ? Math.min((time - previousTime) / 1000, .04) : 1 / 60; previousTime = time;
    if (held && held.target && !held.outside) {
      const delta = held.target.vsub(held.anchor.position);
      const velocity = delta.scale(Math.min(1 / dt, 24));
      if (velocity.length() > 10) velocity.scale(10 / velocity.length(), velocity);
      held.anchor.velocity.copy(velocity);
    }
    const moving = held || [...records.values()].some(r => r.body.sleepState !== CANNON.Body.SLEEPING);
    if (moving) {
      world.step(1 / 60, dt, 3); physicsSteps++;
      for (const r of records.values()) {
        const b = r.body;
        if (![b.position.x, b.position.y, b.position.z].every(Number.isFinite) || b.position.y < -.5 || b.position.y > 5.5 || Math.abs(b.position.x) > 5 || Math.abs(b.position.z) > 3) {
          b.position.set(...r.spec.pos); b.velocity.setZero(); b.angularVelocity.setZero(); b.quaternion.setFromEuler(0, 0, 0); b.aabbNeedsUpdate = true;
        }
        if (b.angularVelocity.length() > 8) b.angularVelocity.scale(8 / b.angularVelocity.length(), b.angularVelocity);
        if (b.velocity.length() > 9) b.velocity.scale(9 / b.velocity.length(), b.velocity);
        containRecord(r);
        // 薄物件抵住边界时，求解器会产生亚像素抖动。持续一秒姿态稳定后休眠。
        if (held || b.sleepState === CANNON.Body.SLEEPING || b.velocity.lengthSquared() > .0484) { r.quiet = null; continue; }
        const q = r.quiet;
        const dot = q ? Math.abs(q.quaternion.x * b.quaternion.x + q.quaternion.y * b.quaternion.y + q.quaternion.z * b.quaternion.z + q.quaternion.w * b.quaternion.w) : 0;
        if (!q || b.position.distanceTo(q.position) > .02 || dot < .9994) r.quiet = { position: b.position.clone(), quaternion: b.quaternion.clone(), since: time };
        else if (time - q.since > 1000) { b.sleep(); r.quiet = null; }
      }
    }
    if (moving || dirty) { syncMeshes(); renderer.clear(true, true, true); renderer.render(scene, camera); framesRendered++; dirty = false; }
    if (moving) { settling = true; requestFrame(); }
    else { previousTime = 0; if (settling || time - lastSaved > 1000) { savePhysical(); lastSaved = time; settling = false; } }
  }
  function resize() {
    width = container.clientWidth; height = Math.max(100, container.clientHeight);
    renderer.setSize(width, height, false);
    const halfWidth = 4.85; const halfHeight = halfWidth * height / Math.max(1, width);
    camera.left = -halfWidth; camera.right = halfWidth; camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix();
    for (const r of records.values()) containRecord(r);
    syncMeshes(); requestFrame();
  }
  function release({ cancel = false } = {}) {
    if (!held) return;
    const r = held.record; world.removeConstraint(held.joint); world.removeBody(held.anchor);
    r.mesh.visible = true; r.body.collisionResponse = true;
    if (cancel) { r.body.position.copy(held.original.position); r.body.quaternion.copy(held.original.quaternion); r.body.velocity.setZero(); r.body.angularVelocity.setZero(); }
    else { r.body.velocity.scale(.35, r.body.velocity); r.body.angularVelocity.scale(.45, r.body.angularVelocity); }
    containRecord(r);
    r.body.wakeUp(); held = null; requestFrame();
  }
  const api = {
    sync(pieces, options = {}) {
      const waiting = pieces.filter(p => !p.inBox); const ids = new Set(waiting.map(p => p.id));
      if (pieces.length > window.ParcelPuzzle.TRAY_LIMITS.maxItems) throw new RangeError('每关最多10件物品，请调整组合');
      const positions = waiting.some(piece => !records.has(piece.id)) ? startPositions(waiting) : null;
      let removed = false;
      for (const [id, r] of records) if (!ids.has(id)) {
        if (held?.record === r) release(); world.removeBody(r.body); scene.remove(r.mesh); disposeModel(r.mesh); records.delete(id); removed = true;
      }
      // 支撑物被取走后，唤醒上层物件使其自然落下。
      if (removed) for (const r of records.values()) { r.quiet = null; r.body.wakeUp(); }
      for (const p of waiting) {
        if (!records.has(p.id)) add(p, positions.get(p.id));
        const r = records.get(p.id);
        if (r.rot !== p.rot) {
          const q = new CANNON.Quaternion(); q.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), -(p.rot - r.rot) * Math.PI / 2);
          r.body.quaternion = q.mult(r.body.quaternion); r.rot = p.rot; r.body.position.y += .15; r.body.aabbNeedsUpdate = true;
          for (const record of records.values()) { record.quiet = null; record.body.wakeUp(); }
        }
      }
      selected = options.selectedId || null; requestFrame();
    },
    select(id) { selected = id; requestFrame(); },
    packingImage,
    pick,
    grab(id, clientX, clientY) {
      release(); const r = records.get(id); if (!r) return;
      const hit = pick(clientX, clientY);
      const point = hit?.id === id ? new CANNON.Vec3(hit.point.x, hit.point.y, hit.point.z) : r.body.position.clone();
      const anchor = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC }); anchor.position.copy(point); world.addBody(anchor);
      const pivot = r.body.pointToLocalFrame(point); const joint = new CANNON.PointToPointConstraint(r.body, pivot, anchor, new CANNON.Vec3(), 65);
      world.addConstraint(joint);
      held = { record: r, anchor, joint, target: point.clone(), liftY: Math.max(point.y + .52, 1.1), original: { position: r.body.position.clone(), quaternion: r.body.quaternion.clone() } };
      r.body.wakeUp(); requestFrame();
    },
    drag(clientX, clientY, outside = false) {
      if (!held) return;
      if (outside !== !!held.outside) {
        held.anchor.velocity.setZero(); held.record.body.velocity.setZero(); held.record.body.angularVelocity.setZero();
        held.anchor.position.copy(held.record.body.pointToWorldFrame(held.joint.pivotA));
        held.target.copy(held.anchor.position);
      }
      held.outside = outside;
      held.record.mesh.visible = !outside; held.record.body.collisionResponse = !outside;
      const point = screenPoint(clientX, clientY, held.liftY);
      if (point && !outside) held.target.set(Math.max(-3.35, Math.min(3.35, point.x)), held.liftY, Math.max(-1.55, Math.min(1.55, point.z)));
      requestFrame();
    },
    release,
    dropAt(id, clientX, clientY) {
      const r = records.get(id); if (!r) return;
      const point = screenPoint(clientX, clientY, .75);
      if (point) r.body.position.set(Math.max(-2.1, Math.min(2.1, point.x)), 1.20, Math.max(-1.05, Math.min(1.05, point.z)));
      r.body.velocity.setZero(); r.body.angularVelocity.set(.35, .2, .25); r.body.aabbNeedsUpdate = true; r.body.wakeUp(); requestFrame();
    },
    shake() {
      release(); shakeCount++;
      const strength = reducedMotion ? .4 : 1;
      for (const r of records.values()) {
        const b = r.body; r.quiet = null; b.wakeUp();
        const direction = Math.random() > .5 ? 1 : -1;
        b.applyImpulse(new CANNON.Vec3((Math.random() - .5) * b.mass * 3.3 * strength, b.mass * (3.5 + Math.random() * 1.1) * strength, (Math.random() - .5) * b.mass * 2 * strength));
        b.angularVelocity.set((Math.random() - .5) * 5.5 * strength, direction * (1.8 + Math.random() * 1.5) * strength, (Math.random() - .5) * 5.0 * strength);
      }
      requestFrame();
    },
    reset(pieces) { release(); saved = {}; for (const r of records.values()) { world.removeBody(r.body); scene.remove(r.mesh); disposeModel(r.mesh); } records.clear(); api.sync(pieces); },
    changeOrder(id, pieces) {
      release(); savePhysical(); orderId = id; storageKey = orderStorageKey(id, window.ParcelPuzzle.getLevel(id).revision); readPhysical();
      for (const r of records.values()) { world.removeBody(r.body); scene.remove(r.mesh); disposeModel(r.mesh); }
      records.clear(); selected = null; api.sync(pieces);
    },
    setPaused(value) { paused = value; if (paused) { release({ cancel: true }); if (frame) cancelAnimationFrame(frame); frame = 0; previousTime = 0; savePhysical(); } else { previousTime = 0; requestFrame(); } },
    setQuality(value) { renderQuality = value === 'smooth' ? 'smooth' : 'standard'; renderer.shadowMap.enabled = renderQuality !== 'smooth'; renderer.setPixelRatio(pixelRatio()); if (width && height) renderer.setSize(width, height, false); scene.traverse(object => { if (object.isMesh) for (const mat of Array.isArray(object.material) ? object.material : [object.material]) mat.needsUpdate = true; }); dirty = true; requestFrame(); },
    diagnostics() {
      return { renderer: 'WebGL / Three.js', quality: renderQuality, pixelRatio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled, physics: 'cannon-es / 3D rigid bodies', bodyCount: records.size, collisionCount, shakeCount, framesRendered, physicsSteps, paused, held: held?.record.mesh.userData.pieceId || null, width, height, sleeping: [...records.values()].every(r => r.body.sleepState === CANNON.Body.SLEEPING), items: [...records].map(([id, r]) => ({ id, position: r.body.position.toArray(), quaternion: r.body.quaternion.toArray(), velocity: r.body.velocity.toArray(), angularVelocity: r.body.angularVelocity.toArray(), sleepState: r.body.sleepState, rot: r.rot, visible: r.mesh.visible, collisionShapes: r.body.shapes.length })) };
    },
    resize,
    dispose() {
      if (disposed) return;
      release({ cancel: true }); savePhysical(); disposed = true; observer.disconnect();
      if (frame) cancelAnimationFrame(frame); frame = 0;
      for (const r of records.values()) disposeModel(r.mesh);
      for (const r of records.values()) scene.remove(r.mesh);
      records.clear(); disposeModel(scene); disposeModel(imageScene); renderer.dispose(); canvas.remove();
      document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', onPageHide);
    }
  };
  const observer = new ResizeObserver(resize); observer.observe(container);
  function onVisibility() { if (disposed) return; if (document.hidden) { release({ cancel: true }); savePhysical(); if (frame) cancelAnimationFrame(frame); frame = 0; previousTime = 0; } else requestFrame(); }
  function onPageHide() { if (!disposed) savePhysical(); }
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); api.setPaused(true); onError?.(); });
  resize(); return api;
}
window.ParcelPile3D = { create };
