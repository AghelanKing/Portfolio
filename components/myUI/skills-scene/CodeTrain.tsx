"use client";

/**
 * The code world: ONE instanced draw call, ONE quad per token, every token rendered exactly once.
 *
 *  - Every token has a persistent world-space position (world.ts), distributed along and around the whole
 *    route. The camera flies through them; nothing is attached to the camera. The base position is a pure
 *    function of distance travelled (no time term), so the journey is scroll-driven and reverses exactly.
 *  - Autonomous idle motion is a separate offset: `position = scrollPosition + idleOffset`. It is deterministic
 *    per token, scaled by uIdle, and returns to zero while scrolling. Tokens that join a logo (or are forming
 *    one) get no idle offset, so logos stay perfectly still.
 *  - When a station is active, the tokens assigned to it (logos.ts) travel from their world position to their
 *    cell in the logo and back again. It is the same instance with one continuous position: no second copy,
 *    no ghost left behind. Tokens that are not part of the logo fade towards the background around it.
 *  - Colour is syntax-aware and baked into the atlas (atlas.ts). Each token has its own measured UV rectangle
 *    and quad aspect, so the logo layout and the shader use the same token dimensions.
 *  - Rendering is depth-tested and depth-written with alpha-to-coverage (MSAA), so text is crisp and correctly
 *    ordered with no transparency sorting. "Dim" is done by blending the colour towards the background, not alpha.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import type { SceneProgress } from "./CameraRig";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import {
  Color, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearSRGBColorSpace, NearestFilter, RGBAFormat, ShaderMaterial, Vector3,
} from "three";
import { createAtlas } from "./atlas";
import { EXTRA_COLORS, TECHS } from "./config";
import { buildLayouts } from "./logos";
import type { Journey } from "./path";
import { scrollActivity } from "./scrollActivity";
import { buildWorld } from "./world";
import { timelineDim } from "./timeline/camera";

const COUNT = { desktop: 960, mobile: 500 };
const VISIBILITY = 0.92; // world-code brightness multiplier (0 = background, 1 = full syntax colour)

// idle blend timing (seconds): hold after scroll stops, blend in, blend out when scrolling starts
const IDLE_HOLD = 0.34;
const IDLE_IN = 0.7;
const IDLE_OUT = 0.18;

// raw sRGB values: no tone mapping, no colour-space conversion, nothing glows
const raw = (hex: string) => {
  const c = new Color().setHex(parseInt(hex.replace("#", ""), 16), LinearSRGBColorSpace);
  return new Vector3(c.r, c.g, c.b);
};
const BG = raw("#050507");

const VERT = /* glsl */ `
attribute float aIdx;
attribute vec4 aUv;
attribute float aAspect;
attribute float aSize;
attribute float aBright;
attribute vec3 aWorld;
attribute vec3 aFace;
attribute vec3 aDrift;

uniform float uTime, uArc, uForm, uStation, uFormSize, uStScale, uK, uIdle;
uniform vec3 uCamPos, uStC, uStR, uStU, uTint;
uniform vec3 uExtraTint[6];
uniform sampler2D uTargets;

varying vec2 vLoc;
varying vec4 vRect;
varying float vShade, vVis, vLogoMix;
varying vec3 vLogoCol;

float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float sm5(float x){ x = clamp(x, 0.0, 1.0); return x*x*x*(x*(x*6.0-15.0)+10.0); }

void main(){
  float h1 = hash(aIdx + 1.0), h2 = hash(aIdx + 7.0), h3 = hash(aIdx + 13.0), h4 = hash(aIdx + 29.0);

  /* ---- logo assignment for the active station ---- */
  vec4 tg = vec4(0.0);
  if (uStation > -0.5) tg = texelFetch(uTargets, ivec2(int(aIdx), int(uStation)), 0);
  bool joins = tg.w > 0.5;
  float formEase = smoothstep(0.05, 0.5, uForm);
  float delay = clamp((tg.y + 0.6) * 0.45, 0.0, 0.6) + h1 * 0.25;     // lines assemble bottom → top
  float ee = joins ? sm5(uForm * 1.85 - delay) : 0.0;

  /* ---- scroll-driven base position: only a function of distance travelled, never of time ---- */
  vec3 p0 = aWorld + aDrift * uArc;

  /* ---- autonomous idle offset: own term, deterministic, zero while scrolling and for logo tokens ---- */
  float idleW = uIdle * (joins ? (1.0 - smoothstep(0.0, 0.06, uForm)) * (1.0 - ee) : 1.0);
  vec3 idleOff = vec3(0.0);
  vec3 faceWob = vec3(0.0);
  if (idleW > 0.0) {
    // three loosely coordinated streams; every token drifts on its own slow, phase-shifted path
    float stream = floor(h3 * 3.0);
    vec3 sdir = stream < 0.5 ? vec3(1.0, 0.2, 0.15) : (stream < 1.5 ? vec3(-0.3, 1.0, -0.25) : vec3(0.12, -0.35, 1.0));
    sdir = normalize(sdir);
    float sp = 0.2 + 0.22 * h2;                                       // slow per-token tempo
    vec3 ph = vec3(h1, h4, h3) * 6.2831853;
    float amp = 0.42 + 0.18 * min(aSize, 3.0);
    vec3 drift = vec3(
      sin(uTime * sp + ph.x) * 0.7,
      sin(uTime * sp * 0.77 + ph.y) * 0.5,
      sin(uTime * sp * 0.61 + ph.z) * 1.05                         // depth: some come closer, some move away
    );
    vec3 pulse = sdir * sin(uTime * (0.1 + 0.04 * stream) + ph.y + stream * 1.9) * 0.45;
    idleOff = (drift + pulse) * amp * idleW;
    faceWob = vec3(
      sin(uTime * sp * 0.83 + ph.y),
      sin(uTime * sp * 0.59 + ph.z),
      sin(uTime * sp * 0.71 + ph.x)
    ) * 0.04 * idleW;                                                  // very slight turn
  }

  vec3 N0 = normalize(aFace + faceWob);
  vec3 Rc = normalize(cross(vec3(0.0, 1.0, 0.0), N0));
  vec3 Uc = cross(N0, Rc);

  /* final world position = scroll-controlled position + idle offset */
  vec3 pBase = p0 + idleOff;
  float d0 = length(pBase - uCamPos);
  float vis = smoothstep(5.0, 14.0, d0) * (1.0 - smoothstep(120.0, 200.0, d0));   // fades to background colour, never to transparency

  /* ---- formation: the same instance travels from its world position into the logo cell and back ---- */
  vec3 p = pBase, R = Rc, U = Uc;
  float size = aSize;
  vec3 logoCol = uTint;
  if (joins) {
    vec3 wt = uStC + (uStR * tg.x + uStU * tg.y) * uStScale;
    vec3 off = (vec3(h1, h2, h3) - 0.5) * 2.0;
    p = mix(pBase, wt, ee) + off * 6.0 * sin(3.14159 * ee);           // arrives exactly on the cell (sin = 0 at ee = 1)
    R = normalize(mix(Rc, uStR, ee));
    U = normalize(mix(Uc, uStU, ee));
    size = mix(aSize, uFormSize, ee);
    if (uStation > 5.5) logoCol = uExtraTint[int(tg.z + 0.5)];
  }

  /* tokens that stay in the world step back around an active logo */
  float keep = joins ? 1.0 : 1.0 - 0.85 * formEase;

  vLoc = uv;
  vRect = aUv;
  vShade = uK * aBright;
  vVis = vis * keep;
  vLogoMix = ee;
  vLogoCol = logoCol;

  vec3 wp = p + (R * position.x * aAspect + U * position.y) * size;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uBG;
varying vec2 vLoc;
varying vec4 vRect;
varying float vShade, vVis, vLogoMix;
varying vec3 vLogoCol;

void main(){
  vec2 loc = vLoc;
  if (!gl_FrontFacing) loc.x = 1.0 - loc.x;                        // never mirrored text when seen from behind
  vec4 tx = texture2D(uAtlas, vRect.xy + loc * vRect.zw);          // premultiplied RGBA from the atlas cell
  float a = clamp((tx.a - 0.12) / 0.7, 0.0, 1.0);
  if (a < 0.02) discard;
  vec3 glyph = tx.rgb / max(tx.a, 0.0001);                         // un-premultiply the filtered colour
  vec3 worldCol = mix(uBG, glyph * vShade, vVis);
  gl_FragColor = vec4(mix(worldCol, vLogoCol, vLogoMix), a);       // alpha → MSAA coverage (alphaToCoverage)
}
`;

interface Props {
  journey: Journey;
  mobile: boolean;
  progress: MutableRefObject<SceneProgress>;
}

export default function CodeTrain({ journey, mobile, progress }: Props) {
  const idle = useRef(0);
  const meshRef = useRef<ThreeElements["mesh"]>(null);

  const res = useMemo(() => {
    const N = mobile ? COUNT.mobile : COUNT.desktop;
    const world = buildWorld(N, mobile);
    const atlas = createAtlas();
    const layouts = buildLayouts(world, atlas.widthPx, mobile);

    const idx = new Float32Array(N);
    const uv = new Float32Array(N * 4);
    const aspect = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      idx[i] = i;
      const c = world.cell[i];
      uv[i * 4] = atlas.uv[c * 4];
      uv[i * 4 + 1] = atlas.uv[c * 4 + 1];
      uv[i * 4 + 2] = atlas.uv[c * 4 + 2];
      uv[i * 4 + 3] = atlas.uv[c * 4 + 3];
      aspect[i] = atlas.aspect[c];
    }

    // exactly ONE quad per token
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute("position", new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geometry.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geometry.setAttribute("aIdx", new InstancedBufferAttribute(idx, 1));
    geometry.setAttribute("aUv", new InstancedBufferAttribute(uv, 4));
    geometry.setAttribute("aAspect", new InstancedBufferAttribute(aspect, 1));
    geometry.setAttribute("aSize", new InstancedBufferAttribute(world.size, 1));
    geometry.setAttribute("aBright", new InstancedBufferAttribute(world.bright, 1));
    geometry.setAttribute("aWorld", new InstancedBufferAttribute(world.pos, 3));
    geometry.setAttribute("aFace", new InstancedBufferAttribute(world.face, 3));
    geometry.setAttribute("aDrift", new InstancedBufferAttribute(world.drift, 3));
    geometry.instanceCount = N;

    const targets = new DataTexture(layouts.data, layouts.width, layouts.height, RGBAFormat, FloatType);
    targets.minFilter = NearestFilter;
    targets.magFilter = NearestFilter;
    targets.generateMipmaps = false;
    targets.needsUpdate = true;

    const tints = TECHS.map((t) => raw(t.color));
    const material = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uArc: { value: 0 }, uForm: { value: 0 }, uStation: { value: -1 },
        uFormSize: { value: 0.2 }, uStScale: { value: 1 }, uK: { value: VISIBILITY }, uIdle: { value: 0 },
        uCamPos: { value: new Vector3() },
        uStC: { value: new Vector3() }, uStR: { value: new Vector3() }, uStU: { value: new Vector3() },
        uTint: { value: new Vector3() }, uBG: { value: BG },
        uExtraTint: { value: EXTRA_COLORS.map(raw) },
        uTargets: { value: targets }, uAtlas: { value: atlas.texture },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: false,
      alphaToCoverage: true, // smooth glyph edges via MSAA coverage: depth-correct, no sorting needed
      depthTest: true,
      depthWrite: true,
      side: DoubleSide,
    });
    return { geometry, material, targets, atlasTexture: atlas.texture, layouts, tints };
  }, [mobile]);

  useEffect(
    () => () => {
      res.geometry.dispose();
      res.material.dispose();
      res.targets.dispose();
      res.atlasTexture.dispose();
    },
    [res],
  );

  useFrame(({ clock }, delta) => {
    // Idle weight: 0 while scrolling, holds briefly after scroll stops, then blends in smoothly.
    const dt = Math.min(delta, 0.05);
    const sinceScroll = (performance.now() - scrollActivity.last) / 1000;
    if (sinceScroll < IDLE_HOLD) idle.current = Math.max(0, idle.current - dt / IDLE_OUT);
    else idle.current = Math.min(1, idle.current + dt / IDLE_IN);
    const w = idle.current;
    const mat = meshRef.current?.material as ShaderMaterial | undefined;
    if (!mat) return;
    const u = mat.uniforms;
    u.uIdle.value = w * w * (3 - 2 * w);
    u.uTime.value = clock.elapsedTime;
    const gone = Math.min(1, progress.current.rd / 0.07); // the code world steps out before the gallery
    mat.visible = gone < 1;
    u.uK.value = VISIBILITY * (1 - 0.8 * timelineDim.v) * (1 - gone);

    const j = journey;
    u.uArc.value = j.arc;
    u.uCamPos.value.copy(j.pos);
    u.uStation.value = j.station;
    u.uForm.value = j.form;
    if (j.station >= 0) {
      u.uStC.value.copy(j.stC);
      u.uStR.value.copy(j.stR);
      u.uStU.value.copy(j.stU);
      u.uStScale.value = j.stScale;
      if (j.station < res.tints.length) u.uTint.value.copy(res.tints[j.station]);
      u.uFormSize.value = res.layouts.h[j.station] * j.stScale;
    }
  });

  return <mesh ref={meshRef} geometry={res.geometry} material={res.material} frustumCulled={false} />;
}
