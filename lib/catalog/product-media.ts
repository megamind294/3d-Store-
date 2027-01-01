const media = new Map<string, string>([
  ['prod-arc-one', '/products/arc-one.svg'],
  ['prod-lumen-keys', '/products/lumen-keys.svg'],
  ['prod-vector-mini', '/products/vector-mini.svg'],
  ['prod-flux-watch', '/products/flux-watch.svg'],
  ['prod-halo-light', '/products/halo-light.svg'],
  ['prod-novapad-pro', '/products/novapad-pro.svg'],
]);

// Product IDs remain stable when operators edit the name, SKU, or slug.
export function productIllustration(productId: string) {
  return media.get(productId);
}
