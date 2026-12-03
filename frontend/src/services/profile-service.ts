import { ApiError, apiRequest, requireSecureApi } from './api';

interface MyProfile {
  salesCount: number;
  purchaseCount: number;
  regionName: string | null;
}

export async function getMyProfile(): Promise<MyProfile> {
  requireSecureApi();
  const profile = await apiRequest<MyProfile>('/api/users/me', { credentials: 'include' });
  if (
    !profile ||
    !Number.isSafeInteger(profile.salesCount) || profile.salesCount < 0 ||
    !Number.isSafeInteger(profile.purchaseCount) || profile.purchaseCount < 0 ||
    (profile.regionName !== null && typeof profile.regionName !== 'string')
  ) {
    throw new ApiError('프로필 응답을 읽을 수 없습니다.');
  }
  return profile;
}

export async function getMyWishlistCount(): Promise<number> {
  requireSecureApi();
  const response = await apiRequest<{ wishes?: unknown }>('/api/wishlist', { credentials: 'include' });
  if (!Array.isArray(response?.wishes)) {
    throw new ApiError('관심 물건 목록 응답을 읽을 수 없습니다.');
  }
  return response.wishes.length;
}
