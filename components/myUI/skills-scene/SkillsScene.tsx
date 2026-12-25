"use client";

import { useMemo, useState, type MutableRefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import CameraRig, { type SceneProgress } from "./CameraRig";
import CodeTrain from "./CodeTrain";
import { createJourney } from "./path";
import ProjectsCode from "./projects/ProjectsCode";
import ProjectsWorld from "./projects/ProjectsWorld";
import TimelineWorld from "./timeline/TimelineWorld";

export type { SceneProgress };

interface Props {
  progress: MutableRefObject<SceneProgress>;
  /** render loop runs only while the section is on screen */
  active: boolean;
  mobile: boolean;
}

/** A near-black void and code. No lights, no fog, no post-processing. */
export default function SkillsScene({ progress, active, mobile }: Props) {
  const journey = useMemo(createJourney, []);
  const [low, setLow] = useState(false);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={low ? 1 : [1, mobile ? 1.5 : 2]}
      camera={{ fov: 55, near: 0.1, far: 500, position: [0, 0, 4] }}
      gl={{ antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" }}
      style={{ width: "100%", height: "100%", pointerEvents: "none" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => e.preventDefault());
      }}
    >
      <PerformanceMonitor onDecline={() => setLow(true)} flipflops={3} />
      <color attach="background" args={["#050507"]} />
      <CameraRig progress={progress} journey={journey} mobile={mobile} />
      <CodeTrain journey={journey} mobile={mobile} progress={progress} />
      <TimelineWorld progress={progress} />
      <ProjectsCode progress={progress} mobile={mobile} journey={journey} />
      <ProjectsWorld progress={progress} mobile={mobile} />
    </Canvas>
  );
}
