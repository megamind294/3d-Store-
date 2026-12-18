export type CatalogCategory = {slug: string; name: string};

export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceGrosz: number;
  inStock: boolean;
  category: CatalogCategory;
  accent: string;
  scenePosition: [number, number, number] | null;
};

export type CatalogSort = 'featured' | 'price-asc' | 'price-desc' | 'name';

export type CatalogQuery = {
  q: string;
  category: string;
  inStock: boolean;
  sort: CatalogSort;
  page: number;
  pageSize: 24;
  minPrice?: number;
  maxPrice?: number;
};

export type CatalogPage = {
  items: CatalogProduct[];
  total: number;
  page: number;
  pageSize: 24;
  totalPages: number;
  categories: CatalogCategory[];
};

export type CatalogRepositoryResult = Pick<CatalogPage, 'items' | 'total' | 'categories'>;

export interface CatalogRepository {
  findPage(query: CatalogQuery): Promise<CatalogRepositoryResult>;
}
