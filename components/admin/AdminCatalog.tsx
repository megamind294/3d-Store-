'use client';

import {useEffect, useState, type FormEvent} from 'react';
import {z} from 'zod';
import {formatPrice} from '../../lib/catalog/format';

const productShape = z.object({
  id: z.string(), name: z.string(), sku: z.string(), slug: z.string(), description: z.string(),
  priceGrosz: z.number(), stock: z.number(), categoryId: z.string(), accent: z.string(), featured: z.boolean(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
});
const listShape = z.object({products: z.array(productShape).max(25)});
const historyShape = z.object({adjustments: z.array(z.object({
  id: z.string(), actorId: z.string(), reason: z.string(), createdAt: z.iso.datetime(),
  previousStock: z.number(), resultingStock: z.number(),
})).max(25)});
type Product = z.infer<typeof productShape>;
type History = z.infer<typeof historyShape>['adjustments'];
type Category = {id: string; name: string};

class AdminRequestError extends Error {
  constructor(readonly status: number) { super('Admin request failed'); }
}

async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, {...options, cache: 'no-store'});
  if (!response.ok) throw new AdminRequestError(response.status);
  return response.json() as Promise<unknown>;
}

function messageFor(error: unknown) {
  switch (error instanceof AdminRequestError ? error.status : 0) {
    case 401: return 'Your session ended. Sign in again.';
    case 403: return 'Administrator access is required.';
    case 400: return 'Check the fields and try again.';
    case 409: return 'The operation conflicted with current data. Check for duplicate SKU or slug, or refresh before retrying.';
    default: return 'Could not confirm the request. Refresh before retrying.';
  }
}

function ProductForm({product, categories, disabled, save}: {
  product?: Product; categories: Category[]; disabled: boolean; save: (value: unknown) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = {
      name: form.get('name'), sku: form.get('sku'), slug: form.get('slug'), description: form.get('description'),
      priceGrosz: Number(form.get('price')), categoryId: form.get('categoryId'), accent: form.get('accent'),
      featured: form.has('featured'),
    };
    save(product ? {action: 'edit', id: product.id, product: value} : {action: 'create', product: value});
  }
  return <form action="/api/admin/products" method="post" onSubmit={submit} className="account-form">
    <label>Name<input name="name" required maxLength={120} defaultValue={product?.name}/></label>
    <label>SKU<input name="sku" required maxLength={64} pattern="[A-Z0-9\x2D]+" defaultValue={product?.sku}/></label>
    <label>Slug<input name="slug" required maxLength={100} defaultValue={product?.slug}/></label>
    <label>Description<textarea name="description" required maxLength={2000} defaultValue={product?.description}/></label>
    <label>Price in grosz (100 = 1 PLN)<input name="price" type="number" required min={0} max={2000000} step={1} defaultValue={product?.priceGrosz}/></label>
    <label>Category<select name="categoryId" required defaultValue={product?.categoryId ?? ''}>
      <option value="" disabled>Choose a category</option>
      {categories.map(({id, name}) => <option key={id} value={id}>{name}</option>)}
    </select></label>
    <label>Accent colour<input name="accent" type="color" defaultValue={product?.accent ?? '#8b5cf6'}/></label>
    <label><span><input name="featured" type="checkbox" defaultChecked={product?.featured}/> Featured</span></label>
    <button className="primary-button" disabled={disabled}>{product ? 'Save product' : 'Create draft'}</button>
  </form>;
}

export function AdminCatalog({categories}: {categories: Category[]}) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{error: boolean; text: string} | null>(null);
  const [history, setHistory] = useState<{id: string; entries: History} | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void request('/api/admin/products?offset=' + offset, {signal: controller.signal}).then((data) => {
      if (!controller.signal.aborted) {
        setProducts(listShape.parse(data).products);
        setNeedsRefresh(false);
      }
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setProducts(null);
        setFeedback({error: true, text: messageFor(error)});
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [offset, revision]);

  function refresh() {
    setLoading(true);
    setRevision((n) => n + 1);
  }
  const disabled = busy || loading;
  const mutationDisabled = disabled || needsRefresh;

  async function mutate(endpoint: 'products' | 'inventory', payload: unknown) {
    if (mutationDisabled) return;
    setBusy(true);
    setFeedback(null);
    try {
      await request('/api/admin/' + endpoint, {
        method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(payload),
      });
      setFeedback({error: false, text: 'Change saved.'});
      setHistory(null);
      refresh();
    } catch (error) {
      if (!(error instanceof AdminRequestError) || error.status >= 409) setNeedsRefresh(true);
      setFeedback({error: true, text: messageFor(error)});
    } finally {
      setBusy(false);
    }
  }
  async function showHistory(productId: string) {
    if (disabled) return;
    setBusy(true);
    setHistory(null);
    setFeedback(null);
    try {
      const result = historyShape.parse(await request('/api/admin/inventory?' + new URLSearchParams({productId})));
      setHistory({id: productId, entries: result.adjustments});
    } catch (error) {
      setFeedback({error: true, text: messageFor(error)});
    } finally {
      setBusy(false);
    }
  }

  return <>
    {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <button className="secondary-button" disabled={disabled} onClick={() => {setFeedback(null); setHistory(null); refresh();}}>Refresh products</button>
    {loading && <p role="status">Loading products…</p>}
    {products && <>
      <details className="account-card"><summary>New product</summary>
        <ProductForm key={revision} categories={categories} disabled={mutationDisabled} save={(value) => {void mutate('products', value);}}/>
      </details>
      {products.length === 0 && <p>No products on this page.</p>}
      {products.map((product) => <details className="account-card" key={product.id}>
        <summary>{product.name} · {product.status} · {product.stock} in stock</summary>
        <p>{product.sku} · {formatPrice(product.priceGrosz)}</p>
        {product.status !== 'ARCHIVED' && <>
          <ProductForm key={revision} product={product} categories={categories} disabled={mutationDisabled}
            save={(value) => {void mutate('products', value);}}/>
          <div className="hero-actions">
            {product.status === 'DRAFT' && <button className="secondary-button" disabled={mutationDisabled}
              onClick={() => {void mutate('products', {action: 'publish', id: product.id});}}>Publish</button>}
            <button className="secondary-button" disabled={mutationDisabled} onClick={() => {
              if (window.confirm('Archive this product? It cannot be published again.')) void mutate('products', {action: 'archive', id: product.id});
            }}>Archive</button>
          </div>
          <h2>Adjust stock</h2>
          <form className="account-form" action="/api/admin/inventory" method="post" key={'stock-' + revision} onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void mutate('inventory', {productId: product.id, expectedStock: product.stock, delta: Number(form.get('delta')), reason: form.get('reason')});
          }}>
            <label>Stock change<input name="delta" type="number" required min={-10000} max={10000} step={1}/></label>
            <label>Reason<input name="reason" required minLength={3} maxLength={240}/></label>
            <button className="primary-button" disabled={mutationDisabled}>Apply stock change</button>
          </form>
        </>}
        <button className="secondary-button" disabled={disabled} onClick={() => {void showHistory(product.id);}}>Recent stock history</button>
        {history?.id === product.id && <section aria-label="Recent manual adjustments">
          {history.entries.length ? <ul>{history.entries.map((entry) => <li key={entry.id}>
            {entry.previousStock} → {entry.resultingStock} · {entry.reason} · <time dateTime={entry.createdAt}>{entry.createdAt}</time>
            {' · '}{entry.actorId}
          </li>)}</ul> : <p>No manual adjustments yet.</p>}
        </section>}
      </details>)}
      <nav className="hero-actions" aria-label="Product pages">
        <button className="secondary-button" disabled={disabled || offset === 0} onClick={() => {setHistory(null); setLoading(true); setOffset(offset - 25);}}>Previous products</button>
        <button className="secondary-button" disabled={disabled || products.length < 25 || offset >= 99975} onClick={() => {setHistory(null); setLoading(true); setOffset(offset + 25);}}>Next products</button>
      </nav>
    </>}
  </>;
}
