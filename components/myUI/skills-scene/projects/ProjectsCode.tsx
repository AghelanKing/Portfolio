"use client";
/* eslint-disable react-hooks/immutability -- React Three Fiber: uniforms and objects are mutated per frame */

/**
 * One code atmosphere for the whole journey (Skills, Timeline, Projects), plus the Projects exit portal.
 * The atmosphere is a single draw call: tokens are fixed in a box that tiles around the camera, so every
 * position is a pure function of the camera and scroll (exactly reversible), plus a small floating drift.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, MeshBasicMaterial, RingGeometry, ShaderMaterial,
} from "three";
import { createAtlas, pickToken, type Atlas } from "../atlas";
import type { SceneProgress } from "../CameraRig";
import type { Journey } from "../path";
import { mulberry32 } from "../rng";
import { scrollActivity } from "../scrollActivity";
import { INTRO_X } from "../timeline/camera";
import { GAP, MILESTONES } from "../timeline/data";
import { focusAt, GALLERY_Z, PORTAL_Z, ss } from "./camera";

const AXIS_X = Math.max(INTRO_X, (MILESTONES.length - 1) * GAP);

const VERT = `attribute vec3 aPos; attribute vec4 aUv; attribute vec2 aSize; attribute vec3 aMeta; // angle, direction, brightness
uniform float uSpin, uFlow, uWrap, uSquash, uTime, uIdle; varying vec2 vUv; varying float vD, vB;
mat2 rot(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }
void main(){
  float s = uSpin * aMeta.y;
  vec3 p = vec3(rot(s) * aPos.xy, aPos.z);
  p.x *= uSquash;
  if (uWrap > 0.5) p.z = mod(aPos.z + uFlow, 120.0) - 116.0;
  p.xy += uIdle * 0.3 * vec2(sin(uTime * 0.4 + aPos.z), cos(uTime * 0.33 + aPos.x));
  p.xy += rot(uWrap > 0.5 ? 0.0 : aMeta.x + s) * (position.xy * aSize);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vD = -mv.z; vB = aMeta.z; vUv = aUv.xy + uv * aUv.zw;
  gl_Position = projectionMatrix * mv;
}`;
const AIR_VERT = `attribute vec3 aPos; attribute vec4 aUv; attribute vec2 aSize; attribute vec3 aMeta; // phase, tilt, brightness
uniform float uFlow, uTime, uBusy, uGallery, uCaption; varying vec2 vUv; varying float vD, vB;
const vec3 BOX = vec3(110.0, 80.0, 130.0);
void main(){
  float ph = aMeta.x;
  vec3 drift = vec3(sin(uTime * (0.17 + 0.03 * ph) + ph * 7.0), sin(uTime * (0.23 - 0.02 * ph) + ph * 3.0), sin(uTime * 0.13 + ph * 5.0)) * vec3(0.9, 1.1, 0.8);
  vec3 rel = mod(aPos + vec3(0.0, 0.0, uFlow) + drift - cameraPosition, BOX) - 0.5 * BOX;
  vec4 mv = viewMatrix * vec4(cameraPosition + rel, 1.0);
  vec4 c = projectionMatrix * mv;
  vec2 n = c.xy / max(c.w, 0.001);
  // keep content clear: calmer centre, and nothing in front of the project screens
  float centre = mix(1.0, smoothstep(0.5, 1.05, length(n * vec2(0.85, 1.05))), uBusy * 0.9);
  float front = max(smoothstep(16.0, 20.0, -mv.z), smoothstep(0.85, 1.05, max(abs(n.x), abs(n.y) * 1.2)));
  vec3 e = abs(rel) / (0.5 * BOX);
  float edge = 1.0 - smoothstep(0.82, 1.0, max(e.x, max(e.y, e.z)));
  float a = aMeta.y + 0.05 * sin(uTime * 0.2 + ph * 9.0);
  mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * (position.xy * aSize);
  vD = -mv.z; vB = aMeta.z * centre * mix(1.0, front, uGallery) * edge * (1.0 - uCaption * 0.9 * (1.0 - smoothstep(-0.45, -0.05, n.y))); vUv = aUv.xy + uv * aUv.zw;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv; varying float vD, vB;
void main(){
  vec4 t = texture2D(uMap, vUv);
  float a = clamp((t.a - 0.12) / 0.7, 0.0, 1.0);
  float k = uShow * vB * smoothstep(1.0, 7.0, vD) * (1.0 - smoothstep(55.0, 105.0, vD));
  if (a < 0.02 || k < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.0196, 0.0196, 0.0275), t.rgb / max(t.a, 0.0001), k), a);
}`;

type Item = { x: number; y: number; z: number; h: number; angle: number; dir: number; bright: number; token: number };

function build(atlas: Atlas, items: Item[], vertexShader: string) {
  const geo = new InstancedBufferGeometry();
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute("position", new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  const attr = (name: string, size: number, get: (i: Item) => number[]) =>
    geo.setAttribute(name, new InstancedBufferAttribute(new Float32Array(items.flatMap(get)), size));
  attr("aPos", 3, (i) => [i.x, i.y, i.z]);
  attr("aUv", 4, (i) => Array.from(atlas.uv.subarray(i.token * 4, i.token * 4 + 4)));
  attr("aSize", 2, (i) => [i.h * atlas.aspect[i.token], i.h]);
  attr("aMeta", 3, (i) => [i.angle, i.dir, i.bright]);
  geo.instanceCount = items.length;
  const mat = new ShaderMaterial({
    uniforms: {
      uMap: { value: atlas.texture }, uSpin: { value: 0 }, uFlow: { value: 0 }, uWrap: { value: 0 }, uSquash: { value: 1 },
      uShow: { value: 0 }, uTime: { value: 0 }, uIdle: { value: 0 }, uBusy: { value: 0 }, uGallery: { value: 0 }, uCaption: { value: 0 },
    },
    vertexShader, fragmentShader: FRAG, alphaToCoverage: true, side: DoubleSide,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, geo, mat };
}

export default function ProjectsCode({ progress, mobile, journey }: { progress: MutableRefObject<SceneProgress>; mobile: boolean; journey: Journey }) {
  const idle = useRef(0);
  const res = useMemo(() => {
    const atlas = createAtlas();
    const rnd = mulberry32(5150);
    const air: Item[] = Array.from({ length: mobile ? 1500 : 2100 }, () => ({
      x: rnd() * 110, y: rnd() * 80, z: rnd() * 130, h: 0.55 + 0.9 * rnd() * rnd(),
      angle: rnd() * 6.28, dir: (rnd() - 0.5) * 0.24, bright: 0.3 + 0.6 * rnd() * rnd() + 0.1 * rnd(), token: pickToken(rnd()),
    }));
    const rings: Item[] = [];
    for (let n = 0; n < 11; n++) {
      const radius = 5 + n * 1.15;
      for (let a = 0; a < Math.PI * 2 - 0.12; ) {
        const token = pickToken(rnd()), h = 0.72;
        const span = (h * atlas.aspect[token] + 0.3) / radius;
        const mid = a + span / 2;
        rings.push({ x: Math.cos(mid) * radius, y: Math.sin(mid) * radius, z: -n * 0.25, h, angle: mid - Math.PI / 2, dir: n % 2 ? -1 : 1, bright: 1 - n * 0.065, token });
        a += span;
      }
    }
    const field = build(atlas, air, AIR_VERT), portal = build(atlas, rings, VERT);
    const rim = new Mesh(new RingGeometry(4.35, 4.42, 128), new MeshBasicMaterial({ color: new Color("#a5c8ff"), transparent: true, depthWrite: false, toneMapped: false }));
    portal.mesh.position.z = rim.position.z = PORTAL_Z - GALLERY_Z;
    const root = new Group();
    root.position.set(AXIS_X, 0, GALLERY_Z);
    root.add(portal.mesh, rim);
    return { atlas, field, portal, rim, root };
  }, [mobile]);

  useEffect(
    () => () => {
      [res.field, res.portal].forEach((p) => { p.geo.dispose(); p.mat.dispose(); });
      res.rim.geometry.dispose();
      res.rim.material.dispose();
      res.atlas.texture.dispose();
    },
    [res],
  );

  useFrame(({ clock }, delta) => {
    const r = progress.current.rd;
    const still = performance.now() - scrollActivity.last > 340;
    idle.current = Math.min(1, Math.max(0, idle.current + Math.min(delta, 0.05) * (still ? 1.4 : -5)));
    const f = focusAt(r);

    // atmosphere: always on, fading out before the portal so the opening looks into darkness
    const air = res.field.mat.uniforms;
    const timeline = ss(progress.current.q, 0.02, 0.14);
    air.uShow.value = 1 - ss(r, 0.82, 0.88);
    res.field.mesh.visible = air.uShow.value > 0;
    air.uTime.value = clock.elapsedTime;
    air.uFlow.value = (f + 2.5) * 6; // 0 at r = 0, so the Timeline handover has no jump
    air.uBusy.value = Math.max(0.65, journey.form, timeline * 0.95, ss(r, 0.02, 0.12));
    air.uGallery.value = ss(r, 0.02, 0.1);
    air.uCaption.value = mobile ? journey.form * (1 - timeline) : 0; // Skills text sits at the bottom on phones

    res.root.visible = r > 0.7 && r < 0.995;
    if (!res.root.visible) return;
    const gate = ss(r, 0.79, 0.86) * (1 - ss(r, 0.95, 0.99));
    const u = res.portal.mat.uniforms;
    u.uShow.value = gate;
    u.uSpin.value = r * 5;
    u.uTime.value = clock.elapsedTime;
    u.uIdle.value = idle.current;
    res.rim.material.opacity = gate * 0.8;
  });

  return (
    <>
      <primitive object={res.field.mesh} />
      <primitive object={res.root} />
    </>
  );
}
