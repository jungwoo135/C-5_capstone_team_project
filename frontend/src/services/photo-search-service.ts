import { ApiError, apiRequest, requireSecureApi } from './api';
import { createImageFormData, type ImageFormSource } from './image-form-data';
import { isItem, type Item } from './item-service';
import { compareItems } from './item-sort';
import type { ListingCategory } from './listing-service';

export const PHOTO_SEARCH_DEMO_MODE = true;
const demoFeaturedTitle = '자전거 팝니다';

export interface PhotoSearchResult {
  recommended?: ListingCategory;
  candidates: ListingCategory[];
  items: Item[];
}

interface PhotoCategory extends ListingCategory {
  confidence?: number;
}

function isCategory(value: unknown): value is PhotoCategory {
  if (!value || typeof value !== 'object') return false;
  const category = value as Partial<ListingCategory>;
  return typeof category.categoryId === 'number' && Number.isSafeInteger(category.categoryId) && category.categoryId > 0 &&
    typeof category.categoryName === 'string' && category.categoryName.trim().length > 0;
}

function categoryConfidence(category: PhotoCategory) {
  const score = category.confidence;
  return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 1 ? score : -1;
}

export function matchesPhotoCategory(item: Item, category: ListingCategory) {
  if (item.categoryId != null) return String(item.categoryId) === String(category.categoryId);
  return item.categoryName?.trim().normalize() === category.categoryName.trim().normalize();
}

export function rankPhotoItems(items: Item[], categories: ListingCategory[]): Item[] {
  const ranked = new Map<string, { item: Item; rank: number }>();
  for (const item of items) {
    if (item.salesStatus && item.salesStatus !== 'ON_SALE') continue;
    const key = String(item.itemId);
    if (ranked.has(key)) continue;
    const index = categories.findIndex((category) => matchesPhotoCategory(item, category));
    ranked.set(key, { item, rank: index < 0 ? categories.length : index });
  }
  return [...ranked.values()]
    .sort((a, b) => a.rank - b.rank || compareItems(a.item, b.item, 'newest'))
    .map(({ item }) => item);
}

export function getPhotoSearchDemoItems(items: Item[]): Item[] {
  const bicycles = rankPhotoItems(items.filter((item) => item.title.includes('자전거')), []);
  const featured = bicycles.find((item) => item.title.trim() === demoFeaturedTitle) ?? bicycles[0];
  if (!featured) return [];
  return [{ ...featured, title: demoFeaturedTitle }, ...bicycles.filter((item) => item !== featured)];
}

export async function searchItemsByPhoto(photo: ImageFormSource): Promise<PhotoSearchResult> {
  requireSecureApi();
  const response = await apiRequest<{ recommended?: unknown; candidates?: unknown; items?: unknown }>(
    '/api/items/search-by-photo', {
      method: 'POST',
      credentials: 'include',
      body: createImageFormData(photo),
      timeoutMs: 30000,
    },
  );
  if (!isCategory(response?.recommended) || !Array.isArray(response.candidates) ||
    !response.candidates.every(isCategory) || !Array.isArray(response.items) || !response.items.every(isItem)) {
    throw new ApiError('사진 검색 결과를 읽을 수 없어요. 다시 시도해 주세요.');
  }

  const categories = new Map([[response.recommended.categoryId, response.recommended]]);
  for (const category of [...response.candidates].sort((a, b) => categoryConfidence(b) - categoryConfidence(a))) {
    if (!categories.has(category.categoryId)) categories.set(category.categoryId, category);
  }
  return { recommended: response.recommended, candidates: [...categories.values()], items: response.items };
}
