import { ApiError, apiRequest, requireSecureApi } from './api';
import { compareItems } from './item-sort';

export const MY_ITEMS_LIMIT = 100;
const PUBLIC_ITEMS_LIMIT = 50;

export interface Item {
  itemId: number | string;
  title: string;
  price: number;
  itemImage?: string | null;
  salesStatus?: string;
  createdAt?: string | null;
  categoryId?: number;
  categoryName?: string | null;
  location?: string | null;
  condition?: string | null;
  content?: string | null;
  sellerId?: number | string | null;
  sellerNickname?: string | null;
  sellerTrustScore?: number | null;
  aiPhotoVerified?: boolean;
}

export function isItem(value: unknown): value is Item {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Item>;
  return (
    ((typeof item.itemId === 'number' && Number.isFinite(item.itemId)) ||
      (typeof item.itemId === 'string' && item.itemId.trim().length > 0)) &&
    typeof item.title === 'string' &&
    typeof item.price === 'number' &&
    Number.isFinite(item.price) &&
    (item.itemImage == null || typeof item.itemImage === 'string') &&
    (item.createdAt == null || typeof item.createdAt === 'string') &&
    (item.categoryName == null || typeof item.categoryName === 'string') &&
    (item.location == null || typeof item.location === 'string') &&
    (item.condition == null || typeof item.condition === 'string') &&
    (item.sellerNickname == null || typeof item.sellerNickname === 'string') &&
    (item.content == null || typeof item.content === 'string')
  );
}

async function readItemList(endpoint: string, options?: RequestInit): Promise<Item[]> {
  const response = await apiRequest<{ items?: unknown }>(endpoint, options);
  if (!Array.isArray(response?.items) || !response.items.every(isItem)) {
    throw new ApiError('상품 목록 응답을 읽을 수 없습니다.');
  }
  return response.items;
}

async function readPublicItemList(endpoint: string): Promise<Item[]> {
  const lists = await Promise.all(['ON_SALE', 'RESERVED'].map((status) =>
    readItemList(`${endpoint}?salesStatus=${status}&limit=${PUBLIC_ITEMS_LIMIT}`)
  ));
  const byId = new Map(lists.flat().map((item) => [String(item.itemId), item]));
  return [...byId.values()]
    .filter((item) => item.salesStatus !== 'SOLD')
    .sort((a, b) => compareItems(a, b, 'newest'))
    .slice(0, PUBLIC_ITEMS_LIMIT);
}

export function getItems() {
  return readPublicItemList('/api/items');
}

export async function getAvailableItems(categoryId?: number) {
  requireSecureApi();
  const params = new URLSearchParams({ salesStatus: 'ON_SALE', limit: categoryId === undefined ? '100' : '50' });
  if (categoryId !== undefined) params.set('categoryId', String(categoryId));
  return readItemList(`/api/items?${params}`, { credentials: 'include' });
}

export function getSellerItems(sellerId: string) {
  return readPublicItemList(`/api/users/${encodeURIComponent(sellerId)}/items`);
}

export async function getMyItems() {
  requireSecureApi();
  return readItemList(`/api/users/me/items?limit=${MY_ITEMS_LIMIT}`, { credentials: 'include' });
}

export async function getItem(itemId: string): Promise<Item | null> {
  try {
    const item = await apiRequest<unknown>(
      `/api/items/${encodeURIComponent(itemId)}`
    );
    if (!isItem(item) || String(item.itemId) !== itemId) {
      throw new ApiError('상품 상세 응답을 읽을 수 없습니다.');
    }
    return item;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
