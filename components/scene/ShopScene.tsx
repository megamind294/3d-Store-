'use client';

import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {CameraGuide, CameraRig} from './CameraRig';
import {Showroom} from './Showroom';
import type {CatalogProduct} from '../../lib/catalog/types';

type ShopSceneProps = {
  reducedMotion: boolean;
  onSelect: (id: string) => void;
  products: CatalogProduct[];
  selectedId: string;
};

export const SHOP_ORBIT_CONTROLS = {
  enablePan: false,
  enableZoom: true,
} as const;

export function ShopScene({products, selectedId, reducedMotion, onSelect}: ShopSceneProps) {
  return (
    <div className="scene-shell">
      <div className="scene-canvas" aria-label="Interactive 3D technology showroom">
        <Canvas shadows dpr={[1, 1.5]} camera={{position: [0, 1.7, 8], fov: 48}}>
          <Showroom products={products} selectedId={selectedId} onSelect={onSelect}/>
          <CameraRig reducedMotion={reducedMotion}/>
          <OrbitControls {...SHOP_ORBIT_CONTROLS} minDistance={2.4} maxDistance={11} minPolarAngle={Math.PI / 3.5} maxPolarAngle={Math.PI / 2.05} target={[0, 1.2, -1.5]}/>
        </Canvas>
      </div>
      <CameraGuide/>
    </div>
  );
}
