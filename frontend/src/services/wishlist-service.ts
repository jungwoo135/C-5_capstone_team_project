import { ApiError, apiRequest, requireSecureApi } from './api';
import { isItem, type Item } from './item-service';

export interface WishlistItem extends Item {
  wishId: number;
  wishedAt: string;
}

const pendingToggles = new Map<number, Promise<boolean>>();

function isWishlistItem(value: unknown): value is WishlistItem {
  if (!isItem(value)) return false;
  const wish = value as Partial<WishlistItem>;
  return typeof wish.wishId === 'number' && Number.isSafeInteger(wish.wishId) && wish.wishId > 0 &&
    typeof wish.wishedAt === 'string';
}

export async function getMyWishlist(): Promise<WishlistItem[]> {
  requireSecureApi();
  await Promise.allSettled(pendingToggles.values());
  const response = await apiRequest<{ wishes?: unknown }>('/api/wishlist', { credentials: 'include' });
  if (!Array.isArray(response?.wishes) || !response.wishes.every(isWishlistItem)) {
    throw new ApiError('관심 물건 목록 응답을 읽을 수 없습니다.');
  }
  return response.wishes;
}

export async function toggleWishlistItem(itemId: Item['itemId']): Promise<boolean> {
  const id = Number(itemId);
  if (!Number.isSafeInteger(id) || id <= 0) throw new ApiError('물품을 찾을 수 없어요.');
  requireSecureApi();

  const pending = pendingToggles.get(id);
  if (pending) return pending;

  const request = apiRequest<{ itemId?: number; wished?: boolean }>('/api/wishlist', {
    method: 'POST',
    body: JSON.stringify({ itemId: id }),
    credentials: 'include',
  }).then((response) => {
    if (response?.itemId !== id || typeof response.wished !== 'boolean') {
      throw new ApiError('관심 물건 저장 결과를 확인할 수 없어요.');
    }
    return response.wished;
  }).finally(() => pendingToggles.delete(id));
  pendingToggles.set(id, request);
  return request;
}
