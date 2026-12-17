'use client';

import {useState, type CSSProperties} from 'react';
import {formatPrice, type ProductPreview} from './products';

type ProductFallbackProps = {
  products: ProductPreview[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  compact?: boolean;
};

export function ProductFallback({products, selectedId, onSelect, compact = false}: ProductFallbackProps) {
  const [internalId, setInternalId] = useState(products[0]?.id ?? '');
  const activeId = selectedId ?? internalId;
  const selected = products.find((product) => product.id === activeId) ?? products[0];

  function select(id: string) {
    setInternalId(id);
    onSelect?.(id);
  }

  if (!selected) return <p>No products are available.</p>;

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
            <span><small>{product.category}</small>{product.name}</span>
            <strong>{formatPrice(product.priceGrosz)}</strong>
          </button>
        ))}
      </div>
      <aside className="selected-product" aria-label="Selected product" role="region">
        <p className="eyebrow">NOW INSPECTING</p>
        <h3>{selected.name}</h3>
        <p>{selected.description}</p>
        <strong>{formatPrice(selected.priceGrosz)}</strong>
        <span>Persistent catalog and cart arrive in milestone 2–3.</span>
      </aside>
    </div>
  );
}
