'use client';

import Image from 'next/image';
import {productIllustration} from '../../lib/catalog/product-media';
import {useState, type CSSProperties} from 'react';
import {useOptionalCart} from '../cart/CartProvider';
import {formatPrice} from '../../lib/catalog/format';
import type {CatalogProduct} from '../../lib/catalog/types';

type ProductFallbackProps = {
  products: CatalogProduct[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  compact?: boolean;
};

export function ProductFallback({products, selectedId, onSelect, compact = false}: ProductFallbackProps) {
  const cart = useOptionalCart();
  const [internalId, setInternalId] = useState(products[0]?.id ?? '');
  const activeId = selectedId ?? internalId;
  const selected = products.find((product) => product.id === activeId) ?? products[0];

  function select(id: string) {
    setInternalId(id);
    onSelect?.(id);
  }

  if (!selected) return <p>No products are available.</p>;

  const illustration = productIllustration(selected.id);

  return (
    <div className={compact ? 'fallback-layout is-compact' : 'fallback-layout'}>
      <div className="fallback-products" aria-label="Showroom products">
        {products.map((product) => (
          <button
            className={product.id === selected.id ? 'fallback-product is-selected' : 'fallback-product'}
            key={product.id}
            type="button"
            aria-label={`Inspect ${product.name}`}
            aria-pressed={product.id === selected.id}
            onClick={() => select(product.id)}
          >
            <span className="product-orb" style={{'--product-accent': product.accent} as CSSProperties} aria-hidden="true"/>
            <span><small>{product.category.name}</small>{product.name}</span>
            <strong>{formatPrice(product.priceGrosz)}</strong>
          </button>
        ))}
      </div>
      <aside className="selected-product" aria-label="Selected product" role="region">
        <p className="eyebrow">NOW INSPECTING</p>
        <h3>{selected.name}</h3>
        {illustration && <Image src={illustration} alt="" width={320} height={240} unoptimized
          style={{width: '100%', maxWidth: 320, height: 'auto'}}/>}
        <p>{selected.description}</p>
        <strong>{formatPrice(selected.priceGrosz)}</strong>
        <span>{selected.inStock ? 'In stock' : 'Currently out of stock'}</span>
        {cart && <button
          className="add-cart-button"
          type="button"
          disabled={!selected.inStock}
          onClick={() => cart.addItem(selected.id)}
        >Add {selected.name} to cart</button>}
      </aside>
    </div>
  );
}
