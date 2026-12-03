import { ApiError, apiRequest, requireSecureApi } from './api';

interface SellerProfile {
  userId: number | string;
  nickname: string;
  regionName?: string | null;
  trustScore?: number | null;
}

export async function getSellerProfile(sellerId: string) {
  try {
    const seller = await apiRequest<SellerProfile>(`/api/users/${encodeURIComponent(sellerId)}`);
    if (!seller || String(seller.userId) !== sellerId || typeof seller.nickname !== 'string') {
      throw new ApiError('판매자 프로필 응답을 읽을 수 없습니다.');
    }
    return seller;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function blockSeller(sellerId: string) {
  requireSecureApi();
  const targetUserId = Number(sellerId);
  if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
    throw new ApiError('판매자 정보를 확인할 수 없습니다.');
  }
  return apiRequest<void>('/api/blocks', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ targetUserId }),
    skipBody: true,
  });
}
