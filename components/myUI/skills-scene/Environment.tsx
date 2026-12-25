"use client";

/**
 * The universe around the path: three star layers, nebula + station glows, light gates,
 * wireframe structures (a different solid for every station), and light trails.
 * All geometry is static or instanced; only a few small matrices are touched per frame.
 */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry,
  DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments,
  MeshBasicMaterial, Object3D, OctahedronGeometry, PerspectiveCamera, Points, Quaternion, ShaderMaterial,
  Sprite, SpriteMaterial, SRGBColorSpace, TetrahedronGeometry, TorusGeometry, Vector3,
} from "three";
import { TECHS } from "./config";
import { FRAMES, PATH_N, STATION_KEY, pointAtP, tangentAtP, type Journey } from "./path";
import { mulberry32 } from "./rng";

/* =============================== stars =============================== */
const STAR_VERT = /* glsl */ `
attribute float aSize; attribute vec3 aColor; attribute float aPh;
uniform float uTime, uPx, uMin;
varying vec3 vC; varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float px = aSize * uPx / max(0.001, -mv.z);
  float tw = 0.78 + 0.22 * sin(uTime * (0.8 + aPh) + aPh * 40.0);
  gl_PointSize = clamp(px, uMin, uMin * 6.0);
  vC = aColor;
  vA = tw * clamp(px / uMin, 0.25, 1.0) * smoothstep(0.5, 3.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vC; varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d); a *= a;
  gl_FragColor = vec4(vC, a * vA);
}`;

interface StarOpts {
  count: number;
  rMin: number;
  rMax: number;
  alongPath: boolean;
  sMin: number;
  sMax: number;
  seed: number;
  follow: boolean;
}
function StarField({ count, rMin, rMax, alongPath, sMin, sMax, seed, follow, journey }: StarOpts & { journey: Journey }) {
  const res = useMemo(() => {
    const rnd = mulberry32(seed);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const ph = new Float32Array(count);
    const pal = ["#9fc4ff", "#ffffff", "#b79bff", "#7fe7ff", "#ffd9a0", "#ffffff"].map((c) => new Color(c));
    const v = new Vector3();
    const c = new Vector3();
    for (let i = 0; i < count; i++) {
      const z = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      v.set(r * Math.cos(a), z, r * Math.sin(a)).multiplyScalar(rMin + (rMax - rMin) * Math.sqrt(rnd()));
      if (alongPath) v.add(pointAtP(rnd() * (PATH_N - 1), c));
      pos.set([v.x, v.y, v.z], i * 3);
      const k = pal[Math.floor(rnd() * pal.length)];
      const dim = 0.55 + rnd() * 0.45;
      col.set([k.r * dim, k.g * dim, k.b * dim], i * 3);
      size[i] = sMin + (sMax - sMin) * Math.pow(rnd(), 3);
      ph[i] = rnd();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    geometry.setAttribute("aColor", new BufferAttribute(col, 3));
    geometry.setAttribute("aSize", new BufferAttribute(size, 1));
    geometry.setAttribute("aPh", new BufferAttribute(ph, 1));
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPx: { value: 1000 }, uMin: { value: 1.2 } },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    return { geometry, material, points };
  }, [count, rMin, rMax, alongPath, sMin, sMax, seed]);

  useEffect(() => () => { res.geometry.dispose(); res.material.dispose(); }, [res]);

  useFrame(({ clock, gl, camera }) => {
    const u = res.material.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uPx.value = gl.domElement.height / (2 * Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360));
    u.uMin.value = gl.getPixelRatio() * 1.1;
    if (follow) res.points.position.copy(journey.pos);
  });
  return <primitive object={res.points} />;
}

/* =============================== nebula =============================== */
function cloudTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const rnd = mulberry32(7);
  const base = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  base.addColorStop(0, "rgba(255,255,255,.5)");
  base.addColorStop(0.4, "rgba(255,255,255,.16)");
  base.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * 70;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d;
    const r = 20 + rnd() * 45;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.09})`);
    rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, 256, 256);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function Nebula({ journey }: { journey: Journey }) {
  const res = useMemo(() => {
    const tex = cloudTexture();
    const rnd = mulberry32(99);
    const group = new Group();
    const pal = ["#4a2bff", "#2a5bff", "#19b8ff", "#8a3bff", "#ff4fa3", "#3a6bff"];
    const mk = (color: string, opacity: number, scale: number) => {
      const m = new SpriteMaterial({
        map: tex, color: new Color(color), transparent: true, opacity, depthWrite: false,
        blending: AdditiveBlending, fog: false,
      });
      m.rotation = rnd() * Math.PI * 2;
      const s = new Sprite(m);
      s.scale.set(scale, scale, 1);
      group.add(s);
      return { s, m };
    };
    const tmp = new Vector3();
    for (let i = 0; i < 18; i++) {
      const { s } = mk(pal[i % pal.length], 0.07 + rnd() * 0.09, 90 + rnd() * 100);
      pointAtP(((i + rnd() * 0.8) / 18) * (PATH_N - 1), tmp);
      const a = rnd() * Math.PI * 2;
      const rad = 45 + rnd() * 55;
      s.position.set(tmp.x + Math.cos(a) * rad, tmp.y + Math.sin(a) * rad * 0.6, tmp.z - rnd() * 20);
    }
    const glows = TECHS.map((t, i) => {
      const f = FRAMES[i];
      const g = mk(t.color, 0, 38);
      g.s.position.copy(f.c).addScaledVector(f.n, -6);
      return g.m;
    });
    const fe = FRAMES[TECHS.length];
    const eg = mk("#7a5bff", 0, 80);
    eg.s.position.copy(fe.c).addScaledVector(fe.n, -8);
    glows.push(eg.m);
    return { tex, group, glows };
  }, []);

  useEffect(
    () => () => {
      res.tex.dispose();
      res.group.children.forEach((c) => (c as Sprite).material.dispose());
    },
    [res],
  );

  useFrame(() => {
    res.glows.forEach((m) => (m.opacity = 0.04));
  });
  return <primitive object={res.group} />;
}

/* =============================== gates & light trails =============================== */
function Gates() {
  const res = useMemo(() => {
    const geo = new TorusGeometry(1, 0.014, 8, 128);
    const mat = new MeshBasicMaterial({
      transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const specs: { P: number; r: number; color: Color }[] = [{ P: 1, r: 14, color: new Color("#8a6bff") }];
    TECHS.forEach((t, i) =>
      specs.push({ P: STATION_KEY[i] - 0.6, r: 9, color: new Color(t.color).lerp(new Color("#ffffff"), 0.25) }),
    );
    specs.push({ P: PATH_N - 1.5, r: 10, color: new Color("#7fa0ff") });
    const mesh = new InstancedMesh(geo, mat, specs.length * 2);
    const p = new Vector3();
    const t = new Vector3();
    const q = new Quaternion();
    const o = new Object3D();
    specs.forEach((s, i) => {
      pointAtP(s.P, p);
      tangentAtP(s.P, t);
      q.setFromUnitVectors(new Vector3(0, 0, 1), t);
      [1, 0.78].forEach((k, j) => {
        o.position.copy(p);
        o.quaternion.copy(q);
        o.scale.setScalar(s.r * k);
        o.updateMatrix();
        mesh.setMatrixAt(i * 2 + j, o.matrix);
        mesh.setColorAt(i * 2 + j, s.color);
      });
    });
    mesh.frustumCulled = false;
    return { geo, mat, mesh };
  }, []);
  useEffect(() => () => { res.geo.dispose(); res.mat.dispose(); res.mesh.dispose(); }, [res]);
  return <primitive object={res.mesh} />;
}

function Streaks({ count }: { count: number }) {
  const res = useMemo(() => {
    const rnd = mulberry32(2024);
    const pos = new Float32Array(count * 6);
    const col = new Float32Array(count * 6);
    const pal = ["#4ad8ff", "#8a6bff", "#4d7bff", "#ffffff"].map((c) => new Color(c));
    const c = new Vector3();
    const t = new Vector3();
    const side = new Vector3();
    for (let i = 0; i < count; i++) {
      const P = rnd() * (PATH_N - 1);
      pointAtP(P, c);
      tangentAtP(P, t);
      side.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(6 + rnd() * 40);
      const len = 3 + rnd() * 14;
      const k = pal[Math.floor(rnd() * pal.length)];
      const a = c.clone().add(side);
      const b = a.clone().addScaledVector(t, len);
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
      const br = 0.3 + rnd() * 0.5;
      col.set([k.r * br, k.g * br, k.b * br, 0, 0, 0], i * 6);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("color", new BufferAttribute(col, 3));
    const mat = new LineBasicMaterial({
      vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const lines = new LineSegments(geo, mat);
    lines.frustumCulled = false;
    return { geo, mat, lines };
  }, [count]);
  useEffect(() => () => { res.geo.dispose(); res.mat.dispose(); }, [res]);
  return <primitive object={res.lines} />;
}

/* =============================== structures =============================== */
/** One solid per station: DOM boxes, CSS rings, JS shards, TS frames, React orbits, Next shells. */
const SOLIDS = [
  () => new BoxGeometry(1, 1, 1),
  () => new TorusGeometry(1, 0.06, 6, 48),
  () => new TetrahedronGeometry(1),
  () => new OctahedronGeometry(1),
  () => new CylinderGeometry(1, 1, 0.08, 6, 1, true),
  () => new IcosahedronGeometry(1, 1),
];

function Structures({ perStation, transit, journey }: { perStation: number; transit: number; journey: Journey }) {
  const res = useMemo(() => {
    const rnd = mulberry32(777);
    const mat = new MeshBasicMaterial({
      wireframe: true, transparent: true, opacity: 0.26, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const group = new Group();
    const dummy = new Object3D();
    const meshes = SOLIDS.map((make, k) => {
      const geo = make();
      const n = perStation + transit;
      const mesh = new InstancedMesh(geo, mat, n);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      const base = new Float32Array(n * 7); // x y z scale rx ry rz
      const spin = new Float32Array(n * 3);
      const f = FRAMES[k];
      const cam = new Vector3(...TECHS[k].cam);
      const tint = new Color(TECHS[k].color).lerp(new Color("#ffffff"), 0.3);
      const neutral = ["#8a6bff", "#4ad8ff", "#4d7bff"].map((c) => new Color(c));
      const p = new Vector3();
      const d = new Vector3();
      for (let i = 0; i < n; i++) {
        if (i < perStation) {
          for (let tries = 0; tries < 12; tries++) {
            d.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(14 + rnd() * 24);
            p.copy(f.c).add(d);
            if (p.distanceTo(cam) > 10) break;
          }
          mesh.setColorAt(i, tint);
        } else {
          pointAtP(rnd() * (PATH_N - 1), p);
          d.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(14 + rnd() * 36);
          p.add(d);
          mesh.setColorAt(i, neutral[Math.floor(rnd() * 3)]);
        }
        base.set([p.x, p.y, p.z, 0.9 + rnd() * 3.4, rnd() * 6, rnd() * 6, rnd() * 6], i * 7);
        spin.set([(rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.15], i * 3);
        dummy.position.copy(p);
        dummy.scale.setScalar(base[i * 7 + 3]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      group.add(mesh);
      return { mesh, geo, base, spin, n };
    });
    return { mat, group, meshes, dummy };
  }, [perStation, transit]);

  useEffect(
    () => () => {
      res.mat.dispose();
      res.meshes.forEach((m) => { m.geo.dispose(); m.mesh.dispose(); });
    },
    [res],
  );

  useFrame(({ clock }) => {
    const tm = clock.elapsedTime + journey.arc * 0.02; // drifts a little more when we move
    const o = res.dummy;
    res.meshes.forEach((m) => {
      for (let i = 0; i < m.n; i++) {
        const b = i * 7;
        const s = i * 3;
        o.position.set(m.base[b], m.base[b + 1], m.base[b + 2]);
        o.rotation.set(m.base[b + 4] + tm * m.spin[s], m.base[b + 5] + tm * m.spin[s + 1], m.base[b + 6] + tm * m.spin[s + 2]);
        o.scale.setScalar(m.base[b + 3]);
        o.updateMatrix();
        m.mesh.setMatrixAt(i, o.matrix);
      }
      m.mesh.instanceMatrix.needsUpdate = true;
    });
  });
  return <primitive object={res.group} />;
}

/* =============================== composition =============================== */
export default function Environment({ journey, mobile }: { journey: Journey; mobile: boolean }) {
  return (
    <>
      <StarField
        journey={journey} follow count={mobile ? 900 : 1800} rMin={420} rMax={520} alongPath={false}
        sMin={0.35} sMax={1.5} seed={11}
      />
      <StarField
        journey={journey} follow={false} count={mobile ? 1800 : 4200} rMin={10} rMax={170} alongPath
        sMin={0.04} sMax={0.17} seed={23}
      />
      <Nebula journey={journey} />
      <Gates />
      <Streaks count={mobile ? 70 : 150} />
      <Structures journey={journey} perStation={mobile ? 7 : 14} transit={mobile ? 4 : 9} />
    </>
  );
}
