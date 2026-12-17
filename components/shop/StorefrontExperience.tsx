'use client';

import dynamic from 'next/dynamic';
import {useState, useSyncExternalStore} from 'react';
import {ExperienceSwitcher} from '../experience/ExperienceSwitcher';
import {prefersReducedMotion, subscribeToReducedMotion} from '../../lib/experience';
import {ProductFallback} from './ProductFallback';
import {previewProducts} from './products';

const ShopScene = dynamic(
  () => import('../scene/ShopScene').then((module) => module.ShopScene),
  {ssr: false, loading: () => <p className="scene-loading" role="status">Preparing the 3D showroom…</p>},
);

export function StorefrontExperience() {
  const [selectedId, setSelectedId] = useState(previewProducts[0].id);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    () => false,
  );
  const fallback = <ProductFallback products={previewProducts} selectedId={selectedId} onSelect={setSelectedId}/>;
  const scene = (
    <div className="scene-layout">
      <ShopScene reducedMotion={reducedMotion} onSelect={setSelectedId}/>
      <ProductFallback compact products={previewProducts} selectedId={selectedId} onSelect={setSelectedId}/>
    </div>
  );

  return <ExperienceSwitcher scene={scene} fallback={fallback}/>;
}
