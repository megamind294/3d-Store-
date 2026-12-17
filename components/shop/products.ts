export type ProductPreview = {
  id: string;
  name: string;
  category: string;
  priceGrosz: number;
  description: string;
  accent: string;
  position: [number, number, number];
};

export const previewProducts: ProductPreview[] = [
  {id: 'arc-one', name: 'Arc One Headphones', category: 'Audio', priceGrosz: 89900, description: 'Spatial audio headphones shaped for long, focused listening.', accent: '#8b5cf6', position: [-3.6, 1.15, -1.5]},
  {id: 'lumen-keys', name: 'Lumen Mechanical Keyboard', category: 'Workspace', priceGrosz: 64900, description: 'Precision input with a compact aluminium frame and warm backlight.', accent: '#22d3ee', position: [-3.6, 1.1, 1.2]},
  {id: 'vector-mini', name: 'Vector Mini Console', category: 'Gaming', priceGrosz: 129900, description: 'A palm-sized concept console for a clean living-room setup.', accent: '#bef264', position: [3.6, 1.1, -1.5]},
  {id: 'flux-watch', name: 'Flux Smartwatch', category: 'Wearables', priceGrosz: 109900, description: 'A minimal wearable concept with a bright edge-to-edge display.', accent: '#fb7185', position: [3.6, 1.1, 1.2]},
  {id: 'halo-light', name: 'Halo Desk Light', category: 'Workspace', priceGrosz: 47900, description: 'Adaptive task lighting with a sculptural circular profile.', accent: '#fbbf24', position: [-1.15, 1.0, -2.4]},
  {id: 'novapad-pro', name: 'NovaPad Pro', category: 'Mobile', priceGrosz: 279900, description: 'A thin creative tablet concept built around a luminous canvas.', accent: '#60a5fa', position: [1.15, 1.0, -2.4]},
];

export function formatPrice(priceGrosz: number) {
  return `${(priceGrosz / 100).toLocaleString('pl-PL')} zł`;
}
