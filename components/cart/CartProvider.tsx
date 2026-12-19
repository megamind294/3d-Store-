'use client';

import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {addCartLine, readCart, removeCartLine, setCartQuantity, writeCart} from '../../lib/cart/storage';
import type {CartLine} from '../../lib/cart/types';

type CartContextValue = {
  items: CartLine[];
  itemCount: number;
  addItem: (productId: string, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({children}: {children: ReactNode}) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const hydration = window.setTimeout(() => {
      setItems(readCart(window.localStorage));
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(hydration);
  }, []);

  useEffect(() => {
    if (hydrated) writeCart(window.localStorage, items);
  }, [hydrated, items]);

  const addItem = useCallback((productId: string, quantity = 1) => {
    setItems((current) => addCartLine(current, productId, quantity));
  }, []);
  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((current) => setCartQuantity(current, productId, quantity));
  }, []);
  const removeItem = useCallback((productId: string) => {
    setItems((current) => removeCartLine(current, productId));
  }, []);
  const clear = useCallback(() => setItems([]), []);
  const value = useMemo(() => ({
    items,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    addItem,
    setQuantity,
    removeItem,
    clear,
  }), [items, addItem, setQuantity, removeItem, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used inside CartProvider.');
  return cart;
}

export function useOptionalCart(): CartContextValue | null {
  return useContext(CartContext);
}
