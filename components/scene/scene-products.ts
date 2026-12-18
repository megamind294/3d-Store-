import type {CatalogProduct} from '../../lib/catalog/types';

export type SceneProduct = CatalogProduct & {scenePosition: [number, number, number]};

export function getSceneProducts(products: CatalogProduct[]): SceneProduct[] {
  return products.filter((product): product is SceneProduct => product.scenePosition !== null);
}

export function sceneProductState(product: CatalogProduct, selectedId: string): 'unplaced' | 'selected' | 'idle' {
  if (product.scenePosition === null) return 'unplaced';
  return product.id === selectedId ? 'selected' : 'idle';
}
