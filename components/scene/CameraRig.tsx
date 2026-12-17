'use client';

import {useEffect, useRef} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {MathUtils, Vector3} from 'three';

const startPosition = new Vector3(0, 1.7, 8);

export function CameraRig({reducedMotion}: {reducedMotion: boolean}) {
  const getThreeState = useThree((state) => state.get);
  const pressed = useRef(new Set<string>());

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'escape'].includes(event.key.toLowerCase())) {
        pressed.current.add(event.key.toLowerCase());
      }
      if (event.key === 'Escape') {
        const {camera} = getThreeState();
        camera.position.copy(startPosition);
        camera.rotation.set(0, 0, 0);
      }
    };
    const up = (event: KeyboardEvent) => pressed.current.delete(event.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [getThreeState]);

  useFrame((_, delta) => {
    const {camera} = getThreeState();
    const speed = reducedMotion ? 1.8 : 2.8;
    const turn = reducedMotion ? 0.75 : 1.15;
    const keys = pressed.current;
    if (keys.has('w')) camera.translateZ(-speed * delta);
    if (keys.has('s')) camera.translateZ(speed * delta);
    if (keys.has('a')) camera.translateX(-speed * delta);
    if (keys.has('d')) camera.translateX(speed * delta);
    if (keys.has('arrowleft')) camera.rotation.y += turn * delta;
    if (keys.has('arrowright')) camera.rotation.y -= turn * delta;
    camera.position.x = MathUtils.clamp(camera.position.x, -5.4, 5.4);
    camera.position.y = MathUtils.clamp(camera.position.y, 1.2, 3.6);
    camera.position.z = MathUtils.clamp(camera.position.z, -4.5, 9);
  });

  return null;
}

export function CameraGuide() {
  return (
    <div className="camera-guide" aria-label="3D camera controls">
      <span><kbd>W A S D</kbd> Move</span>
      <span><kbd>Arrow keys</kbd> Turn</span>
      <span><kbd>Esc</kbd> Reset view</span>
      <span>Drag or pinch on touch screens</span>
    </div>
  );
}
