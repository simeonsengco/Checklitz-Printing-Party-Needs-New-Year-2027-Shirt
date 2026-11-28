import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Product, ShirtSize } from '../types/store';
import { PRODUCTS as BASE_PRODUCTS, ALL_SIZES } from '../data/products';

export const OVERRIDES_KEY = 'checklitz_product_overrides_v1';
export const DESIGNS_KEY = 'checklitz_designs_v1';

export interface ProductOverride {
  price?: number;
  compareAtPrice?: number;
  tag?: string;
  soldOut?: boolean;
}

function readOverrides(): Record<string, ProductOverride> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readDesigns(): Product[] {
  try {
    const raw = localStorage.getItem(DESIGNS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}

function applyOverrides(
  base: Product[],
  overrides: Record<string, ProductOverride>
): Product[] {
  return base.map((p) => {
    const o = overrides[p.id];
    if (!o) return p;
    return {
      ...p,
      price: typeof o.price === 'number' ? o.price : p.price,
      compareAtPrice:
        typeof o.compareAtPrice === 'number' ? o.compareAtPrice : p.compareAtPrice,
      tag: typeof o.tag === 'string' ? o.tag : p.tag,
      soldOut: typeof o.soldOut === 'boolean' ? o.soldOut : p.soldOut ?? false,
    };
  });
}

interface ProductsContextValue {
  products: Product[];
  designs: Product[];
  updateProduct: (id: string, updates: ProductOverride) => void;
  replaceOverrides: (all: Record<string, ProductOverride>) => void;
  addDesign: (design: Product) => void;
}

const ProductsContext = createContext<ProductsContextValue | undefined>(undefined);

export const ProductsProvider = ({ children }: { children: React.ReactNode }) => {
  const [overrides, setOverrides] = useState<Record<string, ProductOverride>>({});
  const [designs, setDesigns] = useState<Product[]>([]);

  useEffect(() => {
    setOverrides(readOverrides());
    setDesigns(readDesigns());
    const handler = () => {
      setOverrides(readOverrides());
      setDesigns(readDesigns());
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  const products = useMemo(() => {
    const overrideMerged = applyOverrides(BASE_PRODUCTS, overrides);
    const designIds = new Set(BASE_PRODUCTS.map((p) => p.id));
    const mergedDesigns = designs
      .filter((d) => d && !designIds.has(d.id))
      .map((d) => ({ ...d, soldOut: d.soldOut ?? false }));
    return [...overrideMerged, ...mergedDesigns];
  }, [overrides, designs]);

  const updateProduct = (id: string, updates: ProductOverride) => {
    const current = readOverrides();
    const merged = { ...current[id], ...updates };
    const next = { ...current, [id]: merged };
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
    setOverrides(next);
  };

  const replaceOverrides = (all: Record<string, ProductOverride>) => {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
    setOverrides(all);
  };

  const addDesign = (design: Product) => {
    const next = [design, ...designs.filter((d) => d.id !== design.id)];
    localStorage.setItem(DESIGNS_KEY, JSON.stringify(next));
    setDesigns(next);
  };

  return (
    <ProductsContext.Provider value={{ products, designs, updateProduct, replaceOverrides, addDesign }}>
      {children}
    </ProductsContext.Provider>
  );
};

export const useProducts = () => useContext(ProductsContext)!;
