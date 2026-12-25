"use client";

import { useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type PerspectiveCamera } from "three";
import { sampleJourney, type Journey } from "./path";
import { applyProjects } from "./projects/camera";
import { applyTimeline } from "./timeline/camera";

export interface SceneProgress {
  /** master scroll progress of the pinned journey, 0..1 (written by GSAP ScrollTrigger) */
  t: number;
  /** About → Skills entrance, 0..1 (written by a second, lightweight ScrollTrigger) */
  entry: number;
  /** Timeline progress 0..1, starts after the Skills finale */
  q: number;
  /** Projects progress 0..1, starts after the Timeline */
  r: number;
  /** damped r, the value the Projects scene and captions use */
  rd: number;
}

/**
 * Reads scroll progress, evaluates the journey and drives the camera.
 * Runs before every other useFrame (priority -1) so the code train and the
 * environment always see this frame's camera.
 */
export default function CameraRig({
  progress, journey, mobile,
}: { progress: MutableRefObject<SceneProgress>; journey: Journey; mobile: boolean }) {
  const { camera, size } = useThree();
  const q = useRef(0);
  useFrame(({ clock }, delta) => {
    const cam = camera as PerspectiveCamera;
    const p = progress.current;
    sampleJourney(p.t, p.entry, size.width / Math.max(1, size.height), mobile, journey);
    // glide towards the scroll position (Timeline only)
    // Timeline + Projects are damped as one value, so Projects cannot start before the Timeline has arrived
    q.current = MathUtils.damp(q.current, p.q + p.r, 5, Math.min(delta, 0.05));
    applyTimeline(q.current < 0.0005 ? 0 : Math.min(1, q.current), journey);
    p.rd = q.current > 1.0005 ? q.current - 1 : 0;
    applyProjects(p.rd, journey);

    // ambient breathing: the only camera motion that is not scroll-driven (a few centimetres)
    const s = clock.elapsedTime;
    journey.pos.x += Math.sin(s * 0.31) * 0.03;
    journey.pos.y += Math.sin(s * 0.23 + 1.3) * 0.025;

    cam.position.copy(journey.pos);
    cam.up.copy(journey.up);
    cam.lookAt(journey.look);
    if (Math.abs(cam.fov - journey.fov) > 0.005) {
      cam.fov = journey.fov;
      cam.updateProjectionMatrix();
    }
  }, -1);
  return null;
}
