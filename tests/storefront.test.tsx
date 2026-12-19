import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {StorefrontPage} from '../components/shop/StorefrontPage';
import {testCatalogPage, testQuery} from './fixtures/catalog';

describe('storefront foundation', () => {
  it('gives every visitor a conventional shopping path', () => {
    render(<StorefrontPage page={testCatalogPage} query={testQuery}/>);

    expect(screen.getByRole('heading', {name: 'Step into the future of shopping'})).toBeInTheDocument();
    expect(screen.getByText('Portfolio demo — no payment is taken.')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Browse products'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Open cart, 0 items'})).toBeInTheDocument();
  });
});
