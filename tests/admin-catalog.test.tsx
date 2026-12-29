import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AdminCatalog} from '../components/admin/AdminCatalog';

afterEach(() => vi.unstubAllGlobals());
const product = {id: 'p', name: 'NOVA Headphones', sku: 'NOVA-1', slug: 'nova-one', description: 'Demo',
  priceGrosz: 1000, stock: 3, categoryId: 'audio', accent: '#abcdef', featured: false, status: 'ACTIVE'};
const categories = [{id: 'audio', name: 'Audio'}];

describe('admin catalog browser interface', () => {
  it('shows access denial without rendering mutation controls', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, {status: 403})));
    render(<AdminCatalog categories={categories}/>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Administrator access is required');
    expect(screen.queryByText('New product')).not.toBeInTheDocument();
  });

  it('submits the displayed stock count and requires a refresh after a conflict', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({products: [product]}))
      .mockResolvedValueOnce(new Response(null, {status: 409}))
      .mockResolvedValueOnce(Response.json({products: [{...product, stock: 1}]}));
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminCatalog categories={categories}/>);
    fireEvent.click(await screen.findByText('NOVA Headphones · ACTIVE · 3 in stock'));
    const change = screen.getByLabelText('Stock change');
    fireEvent.change(change, {target: {value: '2'}});
    fireEvent.change(screen.getByLabelText('Reason'), {target: {value: 'New delivery'}});
    fireEvent.submit(change.closest('form')!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/admin/inventory', expect.objectContaining({
      method: 'POST', body: JSON.stringify({productId: 'p', expectedStock: 3, delta: 2, reason: 'New delivery'}),
    })));
    expect(await screen.findByRole('alert')).toHaveTextContent('refresh before retrying');
    fireEvent.click(screen.getByRole('button', {name: 'Refresh products'}));
    expect(await screen.findByText('NOVA Headphones · ACTIVE · 1 in stock')).toBeInTheDocument();
  });
});
