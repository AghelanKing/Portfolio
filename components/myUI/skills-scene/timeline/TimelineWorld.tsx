"use client";

import { useEffect, useMemo, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Material,
  Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, SRGBColorSpace, Texture,
} from "three";
import type { SceneProgress } from "../CameraRig";
import { mulberry32 } from "../rng";
import { INTRO_X } from "./camera";
import { GAP, MILESTONES, PATH_Z } from "./data";

const MONO = "ui-monospace, Menlo, Consolas, monospace";
const SANS = '"Bricolage Grotesque", system-ui, sans-serif';
const VIOLET = "#a78bfa", BLUE = "#5f7bff", CYAN = "#67e8f9";
const PROJECTS = 5; // milestones from this index on are projects

/** One snippet per milestone, taken from its own story. */
const SNIPPETS = [
  ["// the beginning", "function start() {", "  return 'web';", "}"],
  ["<html>", "  <style> /* CSS */", "  class=\"container\"", "</html>"],
  ["const course = {", "  by: 'Jonas',", "  lang: 'JavaScript',", "};"],
  ["import { useState }", "  from 'react';", "useEffect(() => {", "}, []);"],
  ["// app/page.tsx", "export default", "function Page() {}", "// Next.js"],
  ["$ create-next-app", "  taskflow", "// first Next.js", "// project"],
  ["const project =", "  'Arvan';", "// started:", "// late Sep 2026"],
];

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function label(text: string, font: string, color: string, width: number, height: number) {
  const W = 1024, H = Math.round((W * height) / width);
  const map = canvasTexture(W, H, (g) => {
    g.font = font;
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lines: string[] = [""];
    for (const word of text.split(" ")) {
      const next = `${lines[lines.length - 1]} ${word}`.trim();
      if (g.measureText(next).width > 960 && lines[lines.length - 1]) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    const lh = parseInt(font.match(/(\d+)px/)![1], 10) * 1.3;
    lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * lh));
  });
  const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const mesh = new Mesh(new PlaneGeometry(width, height), mat);
  mesh.renderOrder = 10;
  return mesh;
}

function shape(geo: PlaneGeometry | RingGeometry, color: string) {
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }));
  mesh.renderOrder = 5;
  return mesh;
}

/** Thin filament: lit behind the head, faint ahead, with fine ticks and a small pulse. */
function createFilament() {
  const x0 = INTRO_X - 12, x1 = (MILESTONES.length - 1) * GAP + 16;
  const mat = new ShaderMaterial({
    uniforms: { uHead: { value: x0 }, uShow: { value: 0 } },
    vertexShader: `varying float vX, vY; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vX = w.x; vY = position.y;
      gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uHead, uShow; varying float vX, vY;
      void main(){
        float done = 1.0 - smoothstep(uHead - 0.4, uHead + 0.4, vX);
        float core = 1.0 - smoothstep(0.012, 0.028, abs(vY));
        float tick = step(abs(fract(vX / 1.4) - 0.5), 0.012) * step(abs(vY), 0.14);
        float pulse = exp(-pow((vX - uHead) * 1.6, 2.0)) * exp(-vY * vY * 90.0);
        vec3 c = mix(vec3(0.37,0.48,1.0), vec3(0.40,0.91,0.98), smoothstep(20.0, 70.0, vX));
        float a = max(core * mix(0.16, 0.95, done), tick * mix(0.1, 0.4, done));
        gl_FragColor = vec4(mix(c, vec3(1.0), pulse * 0.7), max(a, pulse) * uShow);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(x1 - x0, 0.5), mat);
  mesh.position.set((x0 + x1) / 2, 0, PATH_Z);
  return mesh;
}

/** One draw call: snippet lines assemble near their milestone, a few tokens drift in the depth. */
function createCode() {
  const rnd = mulberry32(4242);
  const rows: string[] = [];
  const from: number[] = [], to: number[] = [], info: number[] = [];
  SNIPPETS.forEach((lines, i) => {
    const down = i % 2 === 0 ? -1 : 1; // opposite side from the text
    lines.forEach((line, j) => {
      to.push(i * GAP, down * 4.8 + (1.5 - j) * 0.85, PATH_Z - 0.5);
      from.push(i * GAP + (rnd() - 0.5) * 14, down * (2 + rnd() * 9), PATH_Z - 6 - rnd() * 16);
      info.push(rows.length, i * GAP, j, 1);
      rows.push(line);
    });
  });
  const ambient = ["const", "=>", "useState", "export", "import", "React", "</>", "{}"];
  const base = rows.length;
  rows.push(...ambient);
  for (let n = 0; n < 36; n++) {
    const p = [INTRO_X - 10 + ((n + rnd()) / 36) * (6 * GAP - INTRO_X + 20), (rnd() - 0.5) * 22, PATH_Z - 8 - rnd() * 22];
    from.push(...p);
    to.push(...p);
    info.push(base + (n % ambient.length), p[0], 0, 0);
  }
  const R = rows.length;
  const atlas = canvasTexture(512, 64 * R, (g) => {
    g.font = `600 40px ${MONO}`;
    g.textBaseline = "middle";
    rows.forEach((s, i) => {
      g.fillStyle = s.startsWith("//") ? "#7d7b91" : [VIOLET, "#8db8ff", CYAN, "#dce6f5"][i % 4];
      g.fillText(s, 12, i * 64 + 32);
    });
  });
  const quad = new PlaneGeometry(6.4, 0.8);
  const geo = new InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute("position", quad.attributes.position);
  geo.setAttribute("uv", quad.attributes.uv);
  geo.setAttribute("aFrom", new InstancedBufferAttribute(new Float32Array(from), 3));
  geo.setAttribute("aTo", new InstancedBufferAttribute(new Float32Array(to), 3));
  geo.setAttribute("aInfo", new InstancedBufferAttribute(new Float32Array(info), 4));
  geo.instanceCount = info.length / 4;
  const mat = new ShaderMaterial({
    uniforms: { uMap: { value: atlas }, uCam: { value: 0 }, uShow: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `attribute vec3 aFrom, aTo; attribute vec4 aInfo; uniform float uCam, uTime;
      varying vec2 vUv; varying float vA;
      void main(){
        float d = uCam - aInfo.y;
        float e = smoothstep(-11.0 + aInfo.z, -3.0 + aInfo.z, d) * aInfo.w;
        vec3 p = mix(aFrom, aTo, e);
        p.y += sin(uTime * 0.5 + aFrom.x) * 0.15 * (1.0 - e);
        float near = 1.0 - smoothstep(6.0, 13.0, abs(d));
        vA = mix(0.1, 0.5 * near, e);
        vUv = vec2(uv.x, (uv.y + ${(R - 1).toFixed(1)} - aInfo.x) / ${R.toFixed(1)});
        gl_Position = projectionMatrix * viewMatrix * vec4(p + position, 1.0);
      }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv; varying float vA;
      void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < 0.05) discard;
        gl_FragColor = vec4(t.rgb, t.a * vA * uShow);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

function createMilestones() {
  const glow = canvasTexture(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(5,5,7,1)");
    r.addColorStop(0.55, "rgba(5,5,7,.85)");
    r.addColorStop(1, "rgba(5,5,7,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
  return MILESTONES.map((m, i) => {
    const up = i % 2 === 0 ? 1 : -1;
    const project = i >= PROJECTS;
    const accent = project ? CYAN : VIOLET;
    const date = label(`0${i + 1} / 07    ${m.date}`, `600 52px ${MONO}`, accent, 11, 0.9);
    const title = label(m.title, `800 104px ${SANS}`, "#f2efe8", 11, 1.7);
    const text = label(m.text, `500 56px ${SANS}`, "#e4e1da", 10, 2.6);
    const stem = shape(new PlaneGeometry(0.025, 2.4), accent);
    // learning = round node, project = diamond node
    const seg = project ? 4 : 48;
    const node = shape(new RingGeometry(0.3, 0.36, seg), accent);
    const core = shape(new RingGeometry(0, 0.12, seg), "#ffffff");
    const halo = shape(new RingGeometry(0.52, 0.54, seg), BLUE);
    const shade = new Mesh(new PlaneGeometry(15, 8), new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, toneMapped: false }));
    shade.renderOrder = 2; // soft dark backing so text never fights the code
    const group = new Group();
    group.add(shade);
    group.position.set(i * GAP, 0, PATH_Z);
    group.add(date, title, text, stem, node, core, halo);
    return { group, shade, up, date, title, text, stem, node, core, halo };
  });
}

const fade = (m: Mesh, o: number) => ((m.material as Material).opacity = o);

export default function TimelineWorld({ progress }: { progress: MutableRefObject<SceneProgress> }) {
  const res = useMemo(() => {
    const filament = createFilament(), code = createCode(), stones = createMilestones();
    const root = new Group();
    root.add(filament, code, ...stones.map((s) => s.group));
    return { root, filament, code, stones };
  }, []);

  useEffect(
    () => () => {
      res.root.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const mat = o.material as MeshBasicMaterial & ShaderMaterial;
        (mat.map ?? (mat.uniforms?.uMap?.value as Texture | undefined))?.dispose();
        mat.dispose();
        o.geometry.dispose();
      });
    },
    [res],
  );

  useFrame(({ camera, clock, size }) => {
    const show = MathUtils.smoothstep(progress.current.q, 0.05, 0.18) * (1 - MathUtils.smoothstep(progress.current.rd, 0, 0.045));
    res.root.visible = show > 0;
    if (!res.root.visible) return;
    const x = camera.position.x;
    const fit = MathUtils.clamp(size.width / size.height / 1.1, 0.55, 1); // narrow screens

    const line = res.filament.material.uniforms;
    line.uHead.value = x + 3;
    line.uShow.value = show;
    const code = res.code.material.uniforms;
    code.uCam.value = x;
    code.uShow.value = show;
    code.uTime.value = clock.elapsedTime;

    res.stones.forEach((s, i) => {
      const d = x - i * GAP;
      const stage = (a: number) => MathUtils.smoothstep(d, a, a + 6) * show; // staged reveal
      const focus = 1 - MathUtils.smoothstep(Math.abs(d), 3, 13);
      const dim = 0.07 + 0.93 * focus; // only the current milestone is fully lit
      const node = stage(-13), date = stage(-11), title = stage(-9), textStage = stage(-7);
      fade(s.shade, textStage * focus * 0.9);
      s.shade.position.y = s.up * 4.5;
      s.shade.scale.setScalar(Math.max(0.8, fit));
      s.stem.scale.y = Math.max(0.001, date);
      s.stem.position.y = s.up * (0.4 + 1.2 * date);
      fade(s.stem, date * dim * 0.7);
      // text stacks outward from the path, on alternating sides
      const y = s.up > 0 ? [5.9, 4.6, 3.1] : [-3.3, -4.6, -6.1];
      ([[s.date, date], [s.title, title], [s.text, textStage]] as const).forEach(([mesh, r], j) => {
        mesh.scale.setScalar(Math.max(0.8, fit));
        mesh.position.y = y[j] - s.up * (1 - r) * 0.8;
        fade(mesh, r * dim);
      });
      s.node.scale.setScalar(0.4 + 0.6 * node + 0.35 * focus);
      s.node.rotation.z = (1 - focus) * 1.5;
      fade(s.node, node);
      fade(s.core, node * focus);
      s.halo.scale.setScalar(1 + (1 - focus) * 2.2); // closes onto the node as it enters focus
      fade(s.halo, node * focus * 0.8);
    });
  });

  return <primitive object={res.root} />;
}
