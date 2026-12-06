import { File as LocalFile } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { ApiError, apiRequest, requireSecureApi } from './api';

const categoryNames = ['가전·디지털', '의류·패션', '도서', '생활·주방', '기타'];
const imageTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export interface ListingCategory {
  categoryId: number;
  categoryName: string;
}

export interface UploadedListingImage {
  fileName: string;
  url: string;
}

interface ListingInput {
  categoryId: number;
  title: string;
  price: number;
  content: string;
  itemImage: string;
}

export type ListingChanges = Partial<Pick<ListingInput, 'categoryId' | 'title' | 'price' | 'content'>>;

export function isListingCategory(value: unknown): value is ListingCategory {
  if (!value || typeof value !== 'object') return false;
  const { categoryId, categoryName } = value as Partial<ListingCategory>;
  return typeof categoryId === 'number' && Number.isSafeInteger(categoryId) && categoryId > 0 &&
    typeof categoryName === 'string' && categoryNames.includes(categoryName);
}

export async function getListingCategories(): Promise<ListingCategory[]> {
  const response = await apiRequest<{ categories?: unknown }>('/api/categories');
  if (!Array.isArray(response?.categories)) {
    throw new ApiError('카테고리 목록 응답을 읽을 수 없습니다.');
  }
  return response.categories.filter(isListingCategory).sort(
    (a, b) => categoryNames.indexOf(a.categoryName) - categoryNames.indexOf(b.categoryName)
  );
}

export async function uploadListingImage(photo: ImagePickerAsset): Promise<UploadedListingImage> {
  requireSecureApi();
  const file = photo.file ?? new LocalFile(photo.uri);
  if (file.size === 0) {
    throw new ApiError('선택한 사진을 읽을 수 없어요. 사진을 다시 선택해 주세요.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new ApiError('5MB 이하의 사진을 선택해 주세요.');
  }
  const extension = (photo.fileName ?? photo.uri).split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  const mimeType = (photo.file?.type || photo.mimeType || imageTypes[extension] || file.type || 'image/jpeg').toLowerCase();
  if (!Object.values(imageTypes).includes(mimeType)) {
    throw new ApiError('JPG, PNG 또는 WebP 사진을 선택해 주세요.');
  }
  const form = new FormData();
  form.append('image', file);

  const uploaded = await apiRequest<UploadedListingImage>('/api/uploads', {
    method: 'POST',
    body: form,
    credentials: 'include',
    timeoutMs: 30000,
  });
  if (!uploaded || typeof uploaded.fileName !== 'string' || !uploaded.fileName ||
    typeof uploaded.url !== 'string' || !uploaded.url) {
    throw new ApiError('사진 업로드 응답을 읽을 수 없습니다.');
  }
  return uploaded;
}

export async function classifyListingImage(fileName: string): Promise<ListingCategory | null> {
  requireSecureApi();
  const response = await apiRequest<{ recommended?: unknown }>('/api/items/classify', {
    method: 'POST',
    body: JSON.stringify({ fileName }),
    credentials: 'include',
    timeoutMs: 15000,
  });
  return isListingCategory(response?.recommended) ? response.recommended : null;
}

export async function createListing(data: ListingInput): Promise<number> {
  requireSecureApi();
  const result = await apiRequest<{ itemId: number }>('/api/items', {
    method: 'POST',
    body: JSON.stringify(data),
    credentials: 'include',
  });
  if (!result || !Number.isSafeInteger(result.itemId) || result.itemId <= 0) {
    throw new ApiError('등록 결과를 확인할 수 없습니다. 최근 등록 목록을 확인해 주세요.');
  }
  return result.itemId;
}

export async function updateListing(itemId: number | string, changes: ListingChanges): Promise<void> {
  requireSecureApi();
  const result = await apiRequest<{ itemId: number; updatedFields: string[] }>(`/api/items/${encodeURIComponent(itemId)}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
    credentials: 'include',
  });
  if (String(result?.itemId) !== String(itemId) || !Array.isArray(result?.updatedFields) ||
    !Object.keys(changes).every((field) => result.updatedFields.includes(field))) {
    throw new ApiError('저장 결과를 확인할 수 없어요. 다시 시도해 주세요.');
  }
}
