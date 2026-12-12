import { ApiError, apiRequest, requireSecureApi } from './api';
import { getMyWishlist } from './wishlist-service';

interface MyProfile {
  itemCount: number;
  purchaseCount: number;
  regionCode?: string;
  regionName: string | null;
  trustScore?: number | null;
}

export async function getMyProfile(): Promise<MyProfile> {
  requireSecureApi();
  const profile = await apiRequest<MyProfile>('/api/users/me', { credentials: 'include' });
  if (
    !profile ||
    !Number.isSafeInteger(profile.itemCount) || profile.itemCount < 0 ||
    !Number.isSafeInteger(profile.purchaseCount) || profile.purchaseCount < 0 ||
    (profile.regionName !== null && typeof profile.regionName !== 'string')
  ) {
    throw new ApiError('프로필 응답을 읽을 수 없습니다.');
  }
  return profile;
}

export async function getMyWishlistCount(): Promise<number> {
  return (await getMyWishlist()).length;
}
