import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.179.1/build/three.module.js';
import { caliperVariants, shaftFeatures, unitsPerMillimeter } from './caliper.js';

const materials = {
  blue: 0x258ab3, teal: 0x229d91, steel: 0xaec4d1,
  dark: 0x374f63, gold: 0xe9ad57, base: 0x243847,
};

function mesh(parent, geometry, color, x, y, z) {
  const item = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: materials[color], metalness: 0.35, roughness: 0.39,
  }));
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function cylinder(parent, radius, length, color, x, y = 0, z = 0) {
  const item = mesh(parent, new THREE.CylinderGeometry(radius, radius, length, 48), color, x, y, z);
  item.rotation.z = Math.PI / 2;
  return item;
}

function box(parent, width, height, depth, color, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), color, x, y, z);
}

function part(parent, id, x, travel) {
  const group = new THREE.Group();
  group.position.x = x;
  group.userData = { id, x, travel };
  parent.add(group);
  return group;
}

function pump(root) {
  box(root, 5.8, .22, 2, 'base', 0, -.97, 0);
  const motor = part(root, 'motor', -1.7, -1);
  cylinder(motor, .62, 1.38, 'blue', 0);
  for (let index = 0; index < 8; index++) {
    cylinder(motor, .67, .045, 'blue', -.56 + index * .16);
  }
  box(motor, .47, .26, .56, 'dark', 0, .63, 0);
  box(motor, 1.15, .25, .95, 'dark', 0, -.72, 0);
  cylinder(motor, .48, .2, 'dark', -.8);
  const coupling = part(root, 'coupling', -.59, -.37);
  cylinder(coupling, .16, .87, 'steel', 0);
  cylinder(coupling, .33, .33, 'gold', 0);
  const casing = part(root, 'housing', .46, .1);
  cylinder(casing, .77, .48, 'teal', 0);
  cylinder(casing, .82, .11, 'teal', .27);
  box(casing, .64, .32, .84, 'dark', 0, -.69, 0);
  const outlet = cylinder(casing, .31, .75, 'teal', 0, .73);
  outlet.rotation.z = 0;
  const lip = cylinder(casing, .41, .11, 'teal', 0, 1.12);
  lip.rotation.z = 0;
  const impeller = part(root, 'impeller', .8, 1.05);
  cylinder(impeller, .56, .09, 'gold', 0);
  cylinder(impeller, .17, .29, 'steel', .07);
  for (let index = 0; index < 6; index++) {
    const vane = new THREE.Group();
    vane.rotation.x = index * Math.PI / 3;
    box(vane, .105, .34, .075, 'gold', .08, .31, .06).rotation.x = .37;
    impeller.add(vane);
  }
  const cover = part(root, 'cover', 1.04, 2.04);
  cylinder(cover, .78, .23, 'teal', 0);
  cylinder(cover, .32, .49, 'teal', .27);
  cylinder(cover, .42, .12, 'teal', .53);
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4;
    cylinder(cover, .056, .04, 'steel', .13, .68 * Math.cos(angle), .68 * Math.sin(angle));
  }
}

function inspection(root) {
  box(root, 5.8, .2, 2.7, 'base', 0, -.97, 0);
  const colors = { journal: 'steel', shoulder: 'blue', tip: 'dark' };
  const features = Object.fromEntries(shaftFeatures.map(feature => {
    const group = part(root, feature.id, feature.center, 0);
    const radius = (feature.diameter ?? 25) * unitsPerMillimeter / 2;
    cylinder(group, radius, feature.width, colors[feature.id], 0);
    return [feature.id, group];
  }));
  const tip = features.tip;
  for (let index = 0; index < 10; index++) {
    cylinder(tip, .279, .035, 'steel', -.42 + index * .09);
  }
  const caliper = part(root, 'caliper', 0, .8);
  box(caliper, .18, .13, 1.84, 'steel', 0, .78, .84);
  box(caliper, .16, .85, .12, 'steel', 0, .37, -.06);
  const jaw = new THREE.Group();
  caliper.add(jaw);
  box(jaw, .16, .85, .12, 'steel', 0, .37, .06);
  box(jaw, .36, .26, .34, 'dark', 0, .8, .05);
  box(jaw, .22, .12, .015, 'teal', 0, .82, .228);
  return { caliper, jaw, journal: features.journal };
}

function industrialStation(root, id) {
  const component = (name, x, travel, pieces) => {
    const group = part(root, name, x, travel);
    for (const piece of pieces) box(group, ...piece);
  };
  if (id === 'concrete' || id === 'asphalt') {
    const concrete = id === 'concrete';
    component(concrete ? 'subbase' : 'base', 0, -1.15, [[4.3, .34, 2.1, 'gold', 0, -.75, 0]]);
    component(concrete ? 'slab' : 'binder', 0, 0, [[4.15, .28, 1.95, concrete ? 'steel' : 'dark', 0, -.44, 0]]);
    component(concrete ? 'joint' : 'surface', 0, 1.25, concrete
      ? [[.09, .05, 1.95, 'dark', .4, -.28, 0]]
      : [[4.1, .14, 1.95, 'base', 0, -.23, 0], [1.1, .014, .075, 'steel', 0, -.151, 0]]);
    return;
  }
  box(root, 5.6, .2, 2.3, 'base', 0, -.93, 0);
  if (id === 'assembly') {
    component('fixture', -1.4, -.55, [[1.4, .27, 1.4, 'blue', 0, -.66, 0], [.27, .56, 1.4, 'blue', -.54, -.29, 0]]);
    component('bracket', .25, 0, [[1.12, .23, 1.04, 'steel', 0, -.69, 0], [.22, 1.04, 1.04, 'steel', .45, -.14, 0]]);
    const fastener = part(root, 'fastener', 1.55, .65);
    cylinder(fastener, .17, 1.03, 'gold', 0, -.46);
    cylinder(fastener, .29, .22, 'gold', -.51, -.46);
  } else if (id === 'panel') {
    box(root, 4.9, 2.0, .2, 'base', 0, .17, -.55);
    component('breaker', -1.38, -.55, [[.77, 1.43, .66, 'steel', 0, .12, 0], [.36, .43, .22, 'gold', 0, .25, .39]]);
    component('relay', 0, 0, [[.75, .94, .65, 'blue', 0, .12, 0], [.36, .38, .18, 'dark', 0, .19, .42]]);
    component('terminal', 1.37, .55, Array.from({ length: 5 }, (_, i) => [.7, .19, .54, 'teal', 0, -.35+i*.24, 0]));
  } else if (id === 'warehouse') {
    component('rack', -1.43, -.45, [[1.5, .14, 1.02, 'blue', 0, -.38, 0], [1.5, .14, 1.02, 'blue', 0, .55, 0], ...[-.67,.67].map(x => [.14,1.64,1.04,'dark',x,-.01,0])]);
    component('carton', .12, .25, [[.83, .76, .77, 'gold', 0, -.39, 0], [.32, .16, .025, 'steel', 0, -.23, .39]]);
    component('bay', 1.63, .5, [[1.22, .22, 1.5, 'teal', 0, -.69, 0], [1.02, .026, 1.25, 'dark', 0, -.57, 0]]);
  }
}

export function createScene(canvas, onSelect) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1521);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
  const root = new THREE.Group();
  scene.add(root, new THREE.HemisphereLight(0xe7f8ff, 0x526075, 2.5));
  const grid = new THREE.GridHelper(24, 32, 0x34495c, 0x223247);
  grid.position.y = -1.09;
  scene.add(grid);
  const key = new THREE.DirectionalLight(0xe1f7ff, 2.5);
  key.position.set(3, 6, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8ebaff, 1.1);
  fill.position.set(-4, 3, -5);
  scene.add(fill);
  const ray = new THREE.Raycaster();
  function selectHit() {
    const hit = ray.intersectObjects(root.children, true)[0];
    let object = hit?.object;
    while (object && !object.userData.id) object = object.parent;
    if (object) onSelect(object.userData.id);
  }

  if (navigator.xr) {
    navigator.xr.isSessionSupported('immersive-vr').then(supported => {
      if (!supported) return;
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType('local');
      const enter = document.createElement('button');
      enter.type = 'button';
      enter.textContent = 'Inspect in VR';
      const status = document.querySelector('.scene-help');
      const orientation = new THREE.Matrix4();
      for (let index = 0; index < 2; index++) {
        const controller = renderer.xr.getController(index);
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -4)]),
          new THREE.LineBasicMaterial({ color: 0x72ebd0 }),
        );
        controller.add(line);
        line.visible = false;
        renderer.xr.addEventListener('sessionstart', () => { line.visible = true; });
        renderer.xr.addEventListener('sessionend', () => { line.visible = false; });
        controller.addEventListener('select', () => {
          orientation.extractRotation(controller.matrixWorld);
          ray.ray.origin.setFromMatrixPosition(controller.matrixWorld);
          ray.ray.direction.set(0, 0, -1).applyMatrix4(orientation);
          selectHit();
        });
        scene.add(controller);
      }
      enter.addEventListener('click', async () => {
        let session;
        enter.disabled = true;
        try {
          session = await navigator.xr.requestSession('immersive-vr');
          session.addEventListener('end', () => {
            root.position.set(0, 0, 0);
            root.scale.setScalar(1);
            grid.visible = true;
            enter.disabled = false;
          }, { once: true });
          await renderer.xr.setSession(session);
          root.position.set(0, -.38, -1.75);
          root.scale.setScalar(.26);
          grid.visible = false;
        } catch {
          if (session) await session.end().catch(() => {});
          enter.disabled = false;
          status.textContent = 'Could not start VR. The browser workshop is still available.';
        }
      });
      document.querySelector('.stage-controls').append(enter);
    }).catch(() => {});
  }
  const resize = new ResizeObserver(() => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  });
  resize.observe(canvas);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let yaw, pitch, zoom, exploded, rotating, selected, drag, inspectionParts, measurement;

  function reset() {
    yaw = .37;
    pitch = .35;
    zoom = 8.8;
    exploded = false;
    rotating = false;
  }

  reset();
  canvas.addEventListener('pointerdown', event => {
    drag = { x: event.clientX, y: event.clientY, distance: 0 };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    yaw -= dx * .009;
    pitch = THREE.MathUtils.clamp(pitch + dy * .008, -.18, 1.35);
    drag = { x: event.clientX, y: event.clientY, distance: drag.distance + Math.hypot(dx, dy) };
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerup', event => {
    const select = drag && drag.distance < 6;
    drag = null;
    if (!select) return;
    const bounds = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      (event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2,
    ), camera);
    selectHit();
  });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom + event.deltaY * .006, 4, 15);
  }, { passive: false });

  let previousTime;
  renderer.setAnimationLoop(time => {
    const elapsed = Math.min((time - (previousTime ?? time)) / 1000, .05);
    previousTime = time;
    if (rotating) yaw += elapsed * .48;
    const distance = zoom * Math.max(1, 1.12 / camera.aspect);
    if (renderer.xr.isPresenting) {
      camera.position.set(0, 0, 0);
      camera.quaternion.identity();
    } else {
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(yaw) * Math.cos(pitch) * distance,
      );
      camera.lookAt(0, .12, 0);
    }
    for (const group of root.children) {
      if (!group.userData.id) continue;
      const target = group.userData.x + (exploded ? group.userData.travel : 0);
      group.position.x = reducedMotion.matches ? target : THREE.MathUtils.damp(group.position.x, target, 7, elapsed);
    }
    if (inspectionParts && measurement) {
      const { caliper, jaw } = inspectionParts;
      caliper.position.x = measurement.position;
      caliper.position.z = -measurement.opening * unitsPerMillimeter / 2;
      jaw.position.z = measurement.opening * unitsPerMillimeter;
    }
    renderer.render(scene, camera);
  });

  return {
    load(id) {
      root.traverse(object => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      root.clear();
      measurement = undefined;
      inspectionParts = id === 'quality' ? inspection(root) : undefined;
      if (id === 'pump') pump(root);
      else if (id !== 'quality') industrialStation(root, id);
      selected = undefined;
      reset();
    },
    select(id) {
      selected = id;
      for (const group of root.children) {
        group.traverse(object => {
          object.material?.emissive.setHex(group.userData.id === selected ? 0x155c50 : 0);
        });
      }
    },
    setExploded(value) { exploded = value; },
    setRotating(value) { rotating = value; },
    setMeasurement(state, variant = 0) {
      measurement = state;
      if (!inspectionParts) return;
      const scale = caliperVariants[variant].journal / 25;
      inspectionParts.journal.scale.set(1, scale, scale);
      if (!state) {
        inspectionParts.caliper.position.z = .7;
        inspectionParts.jaw.position.z = .95;
      }
    },
    reset,
  };
}
