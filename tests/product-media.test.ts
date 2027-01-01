import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';
import {productIllustration} from '../lib/catalog/product-media';
import {catalogProducts} from '../lib/catalog/seed-data';

describe('repository-managed product artwork', () => {
  it('covers all seeded showroom products with distinct, attributed local SVGs', () => {
    const ledger = readFileSync(resolve('docs/ASSET_ATTRIBUTION.md'), 'utf8');
    const rendered = catalogProducts.filter(product => product.sceneX !== null);
    const files = rendered.map(product => {
      const path = productIllustration(product.id);
      expect(path).toMatch(/^\/products\/[a-z0-9-]+\.svg$/);
      expect(existsSync(resolve('public' + path))).toBe(true);
      expect(ledger).toContain('public' + path);
      return path;
    });
    expect(new Set(files).size).toBe(6);
  });

  it('has no image for unregistered products or arbitrary URL input', () => {
    expect(productIllustration('prod-draft-concept')).toBeUndefined();
    expect(productIllustration('https://example.com/image.svg')).toBeUndefined();
    expect(productIllustration('constructor')).toBeUndefined();
  });
});
