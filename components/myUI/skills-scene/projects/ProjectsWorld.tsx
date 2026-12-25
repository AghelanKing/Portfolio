"use client";
/* eslint-disable react-hooks/immutability -- React Three Fiber: uniforms and objects are mutated per frame */

/** A rotating helix of screens. One strand brings each project to the front; a second fills the depth. */
import { useEffect, useMemo, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CanvasTexture, Color, DoubleSide, Group, MathUtils, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry,
  Quaternion, ShaderMaterial, SRGBColorSpace, Vector3,
} from "three";
import type { SceneProgress } from "../CameraRig";
import { INTRO_X } from "../timeline/camera";
import { GAP, MILESTONES } from "../timeline/data";
import { focusAt, GALLERY_Z, ss } from "./camera";
import { PROJECTS } from "./data";

const N = PROJECTS.length;
const AXIS_X = Math.max(INTRO_X, (MILESTONES.length - 1) * GAP); // where the Timeline ends
const STEP = (Math.PI * 2) / 5, SPACING = 6, RADIUS = 9.5, DIST = 14;

const VERT = `uniform float uBend; varying vec2 vUv; varying float vD;
void main(){ vUv = uv; vec3 p = position; p.z += uBend * (p.x*p.x - 0.0833);
  vec4 mv = modelViewMatrix * vec4(p,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const FRAG = `uniform sampler2D uMap; uniform float uLight; uniform vec3 uBG; varying vec2 vUv; varying float vD;
void main(){
  vec2 e = min(vUv, 1.0 - vUv);
  vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
  vec3 c = texture2D(uMap, uv).rgb;
  if (min(e.x, e.y * 0.625) < 0.0025) c = vec3(0.16, 0.17, 0.24);
  float light = uLight * (1.0 - smoothstep(28.0, 95.0, vD));
  gl_FragColor = vec4(mix(uBG, c, light), 1.0);
  #include <colorspace_fragment>
}`;

function textureFrom(source: HTMLImageElement | null, name: string, max: number) {
  const c = document.createElement("canvas");
  const k = source ? Math.min(1, max / source.naturalWidth) : 1;
  c.width = source ? Math.round(source.naturalWidth * k) : 800;
  c.height = source ? Math.round(source.naturalHeight * k) : 500;
  const g = c.getContext("2d")!;
  if (source) g.drawImage(source, 0, 0, c.width, c.height);
  else {
    g.fillStyle = "#12121a";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#f2efe8";
    g.font = "700 64px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText(name, c.width / 2, c.height / 2);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export default function ProjectsWorld({ progress, mobile }: { progress: MutableRefObject<SceneProgress>; mobile: boolean }) {
  const gl = useThree((s) => s.gl);
  const res = useMemo(() => {
    const geo = new PlaneGeometry(1, 1, 32, 1);
    const blank = PROJECTS.map((p) => textureFrom(null, p.name, 800));
    const bg = new Color("#050507");
    const root = new Group();
    root.position.set(AXIS_X, 0, GALLERY_Z);
    const panels = [0, 1].flatMap((strand) =>
      Array.from({ length: N + 14 }, (_, j) => {
        const k = j - 4;
        const id = (((k + strand * 3) % N) + N) % N;
        const mat = new ShaderMaterial({
          uniforms: { uMap: { value: blank[id] }, uLight: { value: 0 }, uBend: { value: 0 }, uBG: { value: bg } },
          vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide,
        });
        const mesh = new Mesh(geo, mat);
        mesh.frustumCulled = false;
        root.add(mesh);
        return { mesh, mat, k, id, strand };
      }),
    );
    return { geo, blank, root, panels, aspect: PROJECTS.map(() => 1.6), loaded: [] as CanvasTexture[] };
  }, []);

  const tmp = useMemo(
    () => ({ m: new Matrix4(), q: new Quaternion(), flat: new Quaternion(), n: new Vector3(), up: new Vector3(), zero: new Vector3(), p: new Vector3(), f: new Vector3() }),
    [],
  );

  /* screenshots load one by one, starting during the Timeline */
  const loader = useMemo(() => ({ started: false, alive: true }), []);
  useEffect(() => {
    loader.alive = true;
    return () => {
      loader.alive = false;
      res.geo.dispose();
      res.panels.forEach((p) => p.mat.dispose());
      [...res.blank, ...res.loaded].forEach((t) => t.dispose());
    };
  }, [res, loader]);

  const load = async () => {
    for (let i = 0; i < N && loader.alive; i++) {
      const img = new Image();
      img.src = PROJECTS[i].image;
      try { await img.decode(); } catch { console.warn(`Missing project image: ${PROJECTS[i].image}`); continue; }
      if (!loader.alive) return;
      const t = textureFrom(img, PROJECTS[i].name, mobile ? 960 : 1600);
      gl.initTexture(t);
      res.loaded.push(t);
      res.aspect[i] = img.naturalWidth / img.naturalHeight;
      res.panels.forEach((p) => p.id === i && (p.mat.uniforms.uMap.value = t));
    }
  };

  useFrame(({ camera, size }) => {
    const r = progress.current.rd;
    if (!loader.started && progress.current.q > 0.4) {
      loader.started = true;
      void load();
    }
    const f = focusAt(r);
    const show = ss(r, 0.03, 0.11) * (1 - ss(r, 0.83, 0.885));
    res.root.visible = show > 0;

    const viewH = 2 * DIST * Math.tan(MathUtils.degToRad((camera as PerspectiveCamera).fov) / 2);
    const viewW = viewH * (size.width / size.height);
    const narrow = size.width <= 860;

    const titleAmount = ss(r, 0.025, 0.055) * (1 - ss(r, 0.085, 0.12));
    const behindTitle = 1 - 0.65 * titleAmount;

    for (const p of res.panels) {
      const u = p.k - f;
      const hero = p.strand === 0 && p.k >= 0 && p.k < N;
      const w = hero ? 1 - ss(Math.abs(u), 0, 1) : 0;
      const a = -Math.PI / 2 + u * STEP + p.strand * Math.PI;
      const ar = res.aspect[p.id];

      // wall pose: facing the axis, long side running into the depth
      tmp.n.set(-Math.cos(a), -Math.sin(a), 0.55).normalize();
      tmp.up.set(-Math.sin(a), Math.cos(a), 0);
      tmp.q.setFromRotationMatrix(tmp.m.lookAt(tmp.n, tmp.zero, tmp.up));
      const z = -DIST - u * SPACING - p.strand * SPACING * 0.5;
      const radius = RADIUS + 9 * ss(z, -DIST - 3, -DIST + 3); // screens passing the front one open outwards
      tmp.p.set(Math.cos(a) * radius, Math.sin(a) * radius, z);

      // front pose: flat, undistorted, beside its caption
      const fw = Math.min(viewW * (narrow ? 0.92 : 0.6), viewH * (narrow ? 0.42 : 0.68) * ar);
      tmp.f.set(narrow ? 0 : (p.k % 2 ? -1 : 1) * viewW * 0.16, narrow ? viewH * 0.14 : 0, -DIST);

      p.mesh.position.lerpVectors(tmp.p, tmp.f, w);
      p.mesh.quaternion.copy(tmp.q).slerp(tmp.flat, w);
      const width = MathUtils.lerp(6.6, fw, w);
      p.mesh.scale.set(width, width / ar, width);
      p.mat.uniforms.uBend.value = 0.14 * (1 - w);
      p.mat.uniforms.uLight.value = show * behindTitle * MathUtils.lerp(0.55, 1, w);
    }

    /* captions use the same damped value as the 3D, so they never drift apart */
    const set = (el: HTMLElement, o: number) => {
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.02 ? "visible" : "hidden";
      el.style.transform = `translateY(${((1 - o) * 24).toFixed(1)}px)`;
    };
    const root = gl.domElement.closest("section");
    root?.querySelectorAll<HTMLElement>("[data-pj]").forEach((el) => {
      const i = Number(el.dataset.pj);
      set(el, (1 - ss(Math.abs(f - i), 0.05, 0.42)) * ss(r, 0.11, 0.14) * (1 - ss(r, 0.8, 0.83)));
    });
    const title = root?.querySelector<HTMLElement>("[data-pj-title]");
    if (title) set(title, titleAmount);
  });

  return <primitive object={res.root} />;
}
