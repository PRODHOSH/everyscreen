// Builds a watch in Three.js and renders one layer of it to a transparent PNG.
// Runs in a browser page driven by scripts/render-watches.mjs (build time only;
// the extension ships the images, not Three.js).
//
// Coordinates: 1 world unit = 1 CSS px of EveryScreen's frame geometry, x right,
// y up (so CSS y is negated). An orthographic camera looks straight at the front,
// which keeps the screen exactly where the live page is drawn.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const roundedRect = (w, h, r) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};

/** A soft "pillow" slab: the outline is exactly w×h, the edge rounds over by `bevel`. */
function slab(w, h, r, depth, bevel, segments = 10) {
  const shape = roundedRect(w - bevel * 2, h - bevel * 2, Math.max(0.5, r - bevel));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segments, curveSegments: 48 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

function canvasTexture(w, h, draw, repeat = false) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Surface relief for each strap type, as a bump map (light = raised). */
function bandBump(type, wPx, lPx) {
  const W = 256;
  const H = Math.round((256 * lPx) / wPx);
  return canvasTexture(W, H, (ctx, w, h) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, w, h);
    const lines = (step, width, color, angle = 0) => {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      for (let y = -h * 1.5; y < h * 1.5; y += step) ctx.fillRect(-w * 1.5, y, w * 3, width);
      ctx.restore();
    };
    switch (type) {
      case "sport-loop":
      case "trail":
        lines(3, 1.5, "#a8a8a8");
        lines(4, 1, "#5a5a5a", Math.PI / 2);
        break;
      case "braided":
        lines(7, 3, "#b0b0b0", Math.PI / 4);
        lines(7, 2, "#555", -Math.PI / 4);
        break;
      case "alpine":
        lines(14, 9, "#b8b8b8");
        lines(14, 2, "#4a4a4a");
        break;
      case "ocean":
        lines(16, 6, "#aaaaaa");
        break;
      case "milanese":
        lines(2.2, 1.1, "#b0b0b0");
        lines(2.2, 0.6, "#666", Math.PI / 2);
        break;
      case "link":
        lines(h / 9, 3, "#3a3a3a");
        ctx.fillStyle = "#4a4a4a";
        ctx.fillRect(w * 0.33, 0, 2, h);
        ctx.fillRect(w * 0.66, 0, 2, h);
        break;
      default:
        break; // sport, solo: smooth
    }
  });
}

/** Rounded far end, plus the sport band's pin holes, as an alpha map. */
function bandAlpha(type, side, wPx, lPx) {
  const W = 256;
  const H = Math.round((256 * lPx) / wPx);
  return canvasTexture(W, H, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff";
    const r = w * 0.42;
    // v = 0 at the case end (canvas bottom after flipY), rounded at the far end (canvas top)
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.lineTo(w - r, 0);
    ctx.quadraticCurveTo(w, 0, w, r);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    if (type === "sport" && side === "bottom") {
      ctx.fillStyle = "#000";
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(w / 2, h * (0.2 + i * 0.1), w * 0.022, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

const knurl = () =>
  canvasTexture(
    512,
    8,
    (ctx, w) => {
      ctx.fillStyle = "#7a7a7a";
      ctx.fillRect(0, 0, w, 8);
      ctx.fillStyle = "#e0e0e0";
      for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 3, 8);
    },
    true,
  );

/**
 * A product-photo studio: a dark room lit by a few soft panels. Black glass
 * stays black with crisp highlights, and metal gets real contrast.
 */
function studio(roomColor) {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: roomColor, side: THREE.BackSide }));
  env.add(room);
  const panel = (w, h, intensity, x, y, z, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(16, 7, 5, 0, 14, 8); // big softbox above, a little in front
  panel(4, 18, 3.2, -15, 2, 6); // tall strip on the left
  panel(4, 18, 1.8, 15, 0, 3); // rim strip on the right
  panel(22, 10, 0.55, 0, -4, 16); // dim fill from the front (lights the metal facing us)
  panel(30, 6, 0.35, 0, -16, 0, 0xd8dce4); // a soft floor bounce
  return env;
}

/**
 * job: { W, H, scale, kind: "series"|"ultra"|"round", body, screen, top, base,
 *        part: "case"|"glare"|"band", caseHex, bandType, side, pass: "diffuse"|"specular"|"metal" }
 */
export async function render(job) {
  const { W, H, scale, kind, body, part } = job;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(scale);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Metal is lit by a bright studio (a white sweep with softboxes); glass reflects a
  // dark one, so it stays black with crisp highlights, as in product photos.
  scene.environment = pmrem.fromScene(studio(0x8a8c92), 0.04).texture;
  const darkEnv = pmrem.fromScene(studio(0x060607), 0.02).texture;
  // a soft key light from the top left, like a product shot
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(-1, 1.4, 2);
  scene.add(key);
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));

  const camera = new THREE.OrthographicCamera(0, W, 0, -H, -2000, 2000);
  camera.position.set(0, 0, 1000);
  camera.lookAt(0, 0, 0);
  // view straight on, but rotate the lighting world slightly so reflections aren't symmetric
  scene.environmentRotation = new THREE.Euler(0.12, -0.35, 0);

  const cx = body.left + body.width / 2;
  const cy = -(body.top + body.height / 2);
  const depth = body.width * (kind === "ultra" ? 0.3 : 0.27);
  const front = depth / 2;
  const caseColor = new THREE.Color(job.caseHex ?? "#c0c0c0");
  const caseMat =
    kind === "ultra"
      ? new THREE.MeshPhysicalMaterial({ color: caseColor, metalness: 1, roughness: 0.34, anisotropy: 0.6, anisotropyRotation: Math.PI / 2, envMapIntensity: 1.25 })
      : new THREE.MeshPhysicalMaterial({ color: caseColor, metalness: 1, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.2 });
  const polished = new THREE.MeshPhysicalMaterial({ color: caseColor, metalness: 1, roughness: 0.12, envMapIntensity: 1.4 });
  // The glass is drawn black here; its reflections are a separate layer (part "glare")
  // laid over the live screen.
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x050506 });

  const group = new THREE.Group();
  scene.add(group);
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  if (part === "case" || part === "glare") {
    const round = kind === "round";
    const radius = round ? body.width / 2 : body.radius;
    if (part === "case") {
      // the case
      add(slab(body.width, body.height, radius, depth, kind === "ultra" ? body.width * 0.03 : body.width * 0.075, 12), caseMat, cx, cy, 0);
      // buttons and crown on the right (and the Ultra's Action button on the left)
      const right = body.left + body.width;
      const crownW = job.W - right;
      if (kind === "round") {
        for (const f of [0.32, 0.6]) add(new RoundedBoxGeometry(crownW * 1.6, body.height * 0.1, depth * 0.35, 4, crownW * 0.4), caseMat, right - crownW * 0.25, -(body.top + body.height * f), 0);
      } else {
        const crownTop = body.top + body.height * (kind === "ultra" ? 0.2 : 0.18);
        const crownH = body.height * (kind === "ultra" ? 0.24 : 0.2);
        const crownLen = crownW * 1.5;
        const knurlTex = knurl();
        knurlTex.repeat.set(1, 1);
        const crownMat = new THREE.MeshPhysicalMaterial({ color: caseColor, metalness: 1, roughness: 0.3, bumpMap: knurlTex, bumpScale: 2.5, envMapIntensity: 1.3 });
        const crown = add(new THREE.CylinderGeometry(crownH / 2, crownH / 2, crownLen, 96, 1), crownMat, right + crownLen / 2 - crownW * 0.55, -(crownTop + crownH / 2), 0);
        crown.rotation.z = Math.PI / 2;
        // flat polished end cap
        const cap = add(new THREE.CylinderGeometry(crownH * 0.46, crownH * 0.46, 0.8, 64), polished, right + crownLen - crownW * 0.55 + 0.3, -(crownTop + crownH / 2), 0);
        cap.rotation.z = Math.PI / 2;
        const btnTop = body.top + body.height * (kind === "ultra" ? 0.56 : 0.5);
        const btnH = body.height * (kind === "ultra" ? 0.2 : 0.26);
        add(new RoundedBoxGeometry(crownW * 1.4, btnH, depth * 0.4, 4, crownW * 0.35), caseMat, right - crownW * 0.15, -(btnTop + btnH / 2), 0);
        if (kind === "ultra") {
          // crown guard: a raised shoulder around crown and button
          const gTop = crownTop - body.height * 0.05;
          const gH = btnTop + btnH - crownTop + body.height * 0.1;
          add(new RoundedBoxGeometry(crownW * 1.25, gH, depth * 0.7, 6, crownW * 0.45), caseMat, right - crownW * 0.4, -(gTop + gH / 2), 0);
          // the orange Action button
          const orange = new THREE.MeshPhysicalMaterial({ color: 0xff5f0a, metalness: 0.2, roughness: 0.38, clearcoat: 0.6, envMapIntensity: 1 });
          const lead = body.left;
          add(new RoundedBoxGeometry(lead * 2.2, body.height * 0.2, depth * 0.42, 4, lead * 0.7), orange, body.left + lead * 0.15, -(body.top + body.height * 0.34), 0);
        }
      }
      if (kind === "ultra") {
        // raised polished titanium rim around flat sapphire
        const rim = new THREE.Shape();
        const outer = roundedRect(body.width - 4, body.height - 4, radius - 2);
        rim.curves = outer.curves;
        rim.holes.push(roundedRect(body.width - 13, body.height - 13, radius - 6.5));
        const rimGeo = new THREE.ExtrudeGeometry(rim, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 4, curveSegments: 48 });
        add(rimGeo, polished, cx, cy, front - 0.6);
        add(slab(body.width - 12, body.height - 12, radius - 6, 2, 0.4, 2), glassMat, cx, cy, front + 0.2);
      } else {
        // domed glass that runs nearly to the edge
        add(slab(body.width - 9, body.height - 9, round ? (body.width - 9) / 2 : radius - 4.5, 4, 1.8, 10), glassMat, cx, cy, front + 0.6);
      }
    } else {
      // glare: only the glass, so its reflections can be laid over the live screen
      const glare = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: kind === "ultra" ? 0.02 : 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMap: darkEnv, envMapIntensity: kind === "ultra" ? 0.9 : 1.1 });
      if (kind === "ultra") add(slab(body.width - 12, body.height - 12, radius - 6, 2, 0.4, 2), glare, cx, cy, front + 0.2);
      else add(slab(body.width - 9, body.height - 9, round ? (body.width - 9) / 2 : radius - 4.5, 4, 1.8, 10), glare, cx, cy, front + 0.6);
      scene.remove(key);
    }
  }

  if (part === "band") {
    const r = job.side === "top" ? job.top : job.base;
    const bw = r.width;
    const projected = r.height;
    const bend = (52 * Math.PI) / 180; // how far the strap curves away over its visible length
    const R = projected / Math.sin(bend);
    const L = R * bend;
    const geo = new THREE.PlaneGeometry(bw, L, 24, 160);
    const pos = geo.attributes.position;
    const dir = job.side === "top" ? 1 : -1;
    const y0 = job.side === "top" ? -(r.top + r.height) : -r.top; // the case end of the strap
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const s = pos.getY(i) + L / 2; // 0 at the case, L at the far end
      const zl = pos.getZ(i);
      const th = s / R;
      const rr = R - zl;
      pos.setXYZ(i, x, y0 + dir * rr * Math.sin(th), -front * 0.35 - (R - rr * Math.cos(th)));
    }
    geo.computeVertexNormals();
    // flip v for the bottom strap so the case end is always v = 0
    if (dir < 0) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    }
    const bump = bandBump(job.bandType, bw, L);
    const alpha = bandAlpha(job.bandType, job.side, bw, L);
    const metal = job.bandType === "milanese" || job.bandType === "link";
    const rough = { sport: 0.42, solo: 0.55, ocean: 0.4, "sport-loop": 0.85, trail: 0.8, braided: 0.8, alpine: 0.75 }[job.bandType] ?? 0.6;
    let mat;
    if (job.pass === "metal" || metal) mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: job.bandType === "milanese" ? 0.38 : 0.22, bumpMap: bump, bumpScale: 3, alphaMap: alpha, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, envMapIntensity: 1.2 });
    else if (job.pass === "diffuse") mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 1, bumpMap: bump, bumpScale: 3, alphaMap: alpha, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.55 });
    else mat = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: rough, bumpMap: bump, bumpScale: 3, alphaMap: alpha, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, envMap: darkEnv, envMapIntensity: 0.32 });
    add(geo, mat, body.left + body.width / 2, 0, 0);
    if (job.pass === "specular") scene.remove(key);
  }

  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  renderer.dispose();
  pmrem.dispose();
  return url;
}
