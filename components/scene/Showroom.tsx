'use client';

import {useEffect} from 'react';
import type {CatalogProduct} from '../../lib/catalog/types';
import {getSceneProducts, sceneProductState, type SceneProduct} from './scene-products';

function Shelf({x}: {x: number}) {
  return (
    <group position={[x, 1.35, 0]}>
      {[0, .85, 1.7].map((y) => <mesh key={y} position={[0, y - .85, 0]} castShadow receiveShadow><boxGeometry args={[1.45, .08, 5.8]}/><meshStandardMaterial color="#252b42" metalness={.45} roughness={.42}/></mesh>)}
      {[-.68, .68].map((edge) => <mesh key={edge} position={[edge, 0, 0]} castShadow><boxGeometry args={[.08, 2.65, 5.8]}/><meshStandardMaterial color="#141827" metalness={.5}/></mesh>)}
    </group>
  );
}

function ProductDisplay({product, selected, onSelect}: {product: SceneProduct; selected: boolean; onSelect: (id: string) => void}) {
  return (
    <group position={product.scenePosition} scale={selected ? 1.18 : 1}>
      <mesh
        castShadow
        onClick={(event) => { event.stopPropagation(); onSelect(product.id); }}
        onPointerEnter={() => { document.body.style.cursor = 'pointer'; }}
        onPointerLeave={() => { document.body.style.cursor = 'default'; }}
      >
        <boxGeometry args={[.52, .52, .52]}/>
        <meshStandardMaterial color={product.accent} emissive={product.accent} emissiveIntensity={selected ? .72 : .22} metalness={.5} roughness={.25}/>
      </mesh>
    </group>
  );
}

export function Showroom({products, selectedId, onSelect}: {products: CatalogProduct[]; selectedId: string; onSelect: (id: string) => void}) {
  useEffect(() => () => {
    document.body.style.cursor = 'default';
  }, []);

  return (
    <>
      <color attach="background" args={['#080b16']}/>
      <fog attach="fog" args={['#080b16', 8, 20]}/>
      <ambientLight intensity={.85}/>
      <directionalLight castShadow position={[2, 7, 5]} intensity={2.2} color="#c4b5fd" shadow-mapSize={[1024, 1024]}/>
      <pointLight position={[-4, 2.8, -2]} intensity={18} color="#22d3ee" distance={7}/>
      <pointLight position={[4, 2.8, 1]} intensity={15} color="#8b5cf6" distance={7}/>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[14, 18]}/><meshStandardMaterial color="#101421" roughness={.72} metalness={.18}/></mesh>
      <mesh position={[0, 2.5, -5]} receiveShadow><boxGeometry args={[14, 5, .15]}/><meshStandardMaterial color="#121728"/></mesh>
      <Shelf x={-4.2}/><Shelf x={4.2}/>
      <mesh position={[0, .55, -2.4]} castShadow receiveShadow><boxGeometry args={[3.4, .18, 1.35]}/><meshStandardMaterial color="#30364f" metalness={.6} roughness={.32}/></mesh>
      <mesh position={[0, .22, -2.4]} castShadow><boxGeometry args={[2.7, .7, .75]}/><meshStandardMaterial color="#151a2b" metalness={.45}/></mesh>
      {getSceneProducts(products).map((product) => (
        <ProductDisplay key={product.id} product={product} selected={sceneProductState(product, selectedId) === 'selected'} onSelect={onSelect}/>
      ))}
    </>
  );
}
