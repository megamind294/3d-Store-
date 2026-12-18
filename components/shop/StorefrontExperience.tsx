'use client';

import dynamic from 'next/dynamic';
import {useState, useSyncExternalStore} from 'react';
import {ExperienceSwitcher} from '../experience/ExperienceSwitcher';
import {prefersReducedMotion, subscribeToReducedMotion} from '../../lib/experience';
import {ProductFallback} from './ProductFallback';
import type {CatalogProduct} from '../../lib/catalog/types';

const ShopScene = dynamic(
  () => import('../scene/ShopScene').then((module) => module.ShopScene),
  {ssr: false, loading: () => <p className="scene-loading" role="status">Preparing the 3D showroom…</p>},
);

export function StorefrontExperience({products}: {products: CatalogProduct[]}) {
  const [selectedId, setSelectedId] = useState(products[0].id);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    () => false,
  );
  const fallback = <ProductFallback products={products} selectedId={selectedId} onSelect={setSelectedId}/>;
  const scene = (
    <div className="scene-layout">
      <ShopScene products={products} selectedId={selectedId} reducedMotion={reducedMotion} onSelect={setSelectedId}/>
      <ProductFallback compact products={products} selectedId={selectedId} onSelect={setSelectedId}/>
    </div>
  );

  return <ExperienceSwitcher scene={scene} fallback={fallback}/>;
}
