export const catalogCategories = [
  {id: 'cat-audio', slug: 'audio', name: 'Audio'},
  {id: 'cat-workspace', slug: 'workspace', name: 'Workspace'},
  {id: 'cat-gaming', slug: 'gaming', name: 'Gaming'},
  {id: 'cat-wearables', slug: 'wearables', name: 'Wearables'},
  {id: 'cat-mobile', slug: 'mobile', name: 'Mobile'},
] as const;

export const catalogProducts = [
  {id: 'prod-arc-one', sku: 'NOVA-AUD-001', slug: 'arc-one-headphones', name: 'Arc One Headphones', description: 'Spatial audio headphones shaped for long, focused listening.', priceGrosz: 89900, stock: 14, featured: true, accent: '#8b5cf6', categoryId: 'cat-audio', sceneX: -3.6, sceneY: 1.15, sceneZ: -1.5},
  {id: 'prod-lumen-keys', sku: 'NOVA-WRK-001', slug: 'lumen-mechanical-keyboard', name: 'Lumen Mechanical Keyboard', description: 'Precision input with a compact aluminium frame and warm backlight.', priceGrosz: 64900, stock: 9, featured: true, accent: '#22d3ee', categoryId: 'cat-workspace', sceneX: -3.6, sceneY: 1.1, sceneZ: 1.2},
  {id: 'prod-vector-mini', sku: 'NOVA-GAM-001', slug: 'vector-mini-console', name: 'Vector Mini Console', description: 'A palm-sized concept console for a clean living-room setup.', priceGrosz: 129900, stock: 6, featured: true, accent: '#bef264', categoryId: 'cat-gaming', sceneX: 3.6, sceneY: 1.1, sceneZ: -1.5},
  {id: 'prod-flux-watch', sku: 'NOVA-WEA-001', slug: 'flux-smartwatch', name: 'Flux Smartwatch', description: 'A minimal wearable concept with a bright edge-to-edge display.', priceGrosz: 109900, stock: 11, featured: false, accent: '#fb7185', categoryId: 'cat-wearables', sceneX: 3.6, sceneY: 1.1, sceneZ: 1.2},
  {id: 'prod-halo-light', sku: 'NOVA-WRK-002', slug: 'halo-desk-light', name: 'Halo Desk Light', description: 'Adaptive task lighting with a sculptural circular profile.', priceGrosz: 47900, stock: 18, featured: false, accent: '#fbbf24', categoryId: 'cat-workspace', sceneX: -1.15, sceneY: 1, sceneZ: -2.4},
  {id: 'prod-novapad-pro', sku: 'NOVA-MOB-001', slug: 'novapad-pro', name: 'NovaPad Pro', description: 'A thin creative tablet concept built around a luminous canvas.', priceGrosz: 279900, stock: 4, featured: true, accent: '#60a5fa', categoryId: 'cat-mobile', sceneX: 1.15, sceneY: 1, sceneZ: -2.4},
  {id: 'prod-draft-concept', sku: 'NOVA-DRAFT-001', slug: 'draft-concept', name: 'Draft Concept', description: 'Unpublished fixture used to verify catalog publication boundaries.', priceGrosz: 19900, stock: 2, status: 'DRAFT' as const, featured: false, accent: '#94a3b8', categoryId: 'cat-mobile', sceneX: null, sceneY: null, sceneZ: null},
] as const;
