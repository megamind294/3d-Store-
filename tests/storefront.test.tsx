import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import Home from '../app/page';

describe('storefront foundation', () => {
  it('gives every visitor a conventional shopping path', () => {
    render(<Home/>);

    expect(screen.getByRole('heading', {name: 'Step into the future of shopping'})).toBeInTheDocument();
    expect(screen.getByText('Portfolio demo — no payment is taken.')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Browse products'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: /open cart/i})).not.toBeInTheDocument();
  });
});
