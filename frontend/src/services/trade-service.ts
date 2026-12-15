import { ApiError, apiRequest, requireSecureApi } from './api';

interface TradeHistoryItem {
  itemId: number;
  title: string;
  price: number;
  itemImage: string | null;
  tradedAt: string;
  evaluated: boolean;
}

export interface Purchase extends TradeHistoryItem {
  purchaseId: number;
  sellerId: number | null;
  sellerNickname: string | null;
}

export interface Sale extends TradeHistoryItem {
  salesId: number;
  buyerId: number | null;
}

export type TradeRole = 'SELLER' | 'BUYER';
export type ReviewScore = 1 | 2 | 3 | 4 | 5;
export const REVIEW_TEXT_LIMIT = 500;
export const TEST_TRADE_REOPEN_ENABLED = process.env.EXPO_PUBLIC_ENABLE_TEST_TRADE_REOPEN === 'true';

interface TradeReview {
  itemId: number;
  memberTypeCode: TradeRole;
  mannerScore: ReviewScore;
  commScore: ReviewScore;
  timeScore: ReviewScore;
  reviewText?: string;
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isTrade(value: unknown): value is TradeHistoryItem {
  if (!value || typeof value !== 'object') return false;
  const trade = value as Partial<TradeHistoryItem>;
  return isId(trade.itemId) && typeof trade.title === 'string' &&
    typeof trade.price === 'number' && Number.isFinite(trade.price) &&
    (trade.itemImage === null || typeof trade.itemImage === 'string') &&
    typeof trade.tradedAt === 'string' && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(trade.tradedAt) &&
    typeof trade.evaluated === 'boolean';
}

function isPurchase(value: unknown): value is Purchase {
  if (!isTrade(value)) return false;
  const { purchaseId, sellerId, sellerNickname } = value as Partial<Purchase>;
  return isId(purchaseId) && (sellerId === null || isId(sellerId)) &&
    (sellerNickname === null || typeof sellerNickname === 'string');
}

function isSale(value: unknown): value is Sale {
  if (!isTrade(value)) return false;
  const { salesId, buyerId } = value as Partial<Sale>;
  return isId(salesId) && (buyerId === null || isId(buyerId));
}

function getTradeHistory() {
  requireSecureApi();
  return apiRequest<{ purchases?: unknown; sales?: unknown }>('/api/users/me/trades', { credentials: 'include' });
}

export async function getMyPurchases(): Promise<Purchase[]> {
  const result = await getTradeHistory();
  if (!Array.isArray(result?.purchases) || !result.purchases.every(isPurchase)) {
    throw new ApiError('구매 내역 응답을 읽을 수 없어요.');
  }
  return [...result.purchases].sort((a, b) => b.tradedAt.localeCompare(a.tradedAt) || b.purchaseId - a.purchaseId);
}

export async function getMySales(): Promise<Sale[]> {
  const result = await getTradeHistory();
  if (!Array.isArray(result?.sales) || !result.sales.every(isSale)) {
    throw new ApiError('판매 내역 응답을 읽을 수 없어요.');
  }
  return result.sales;
}

export async function reopenTestTrade(sale: Pick<Sale, 'itemId' | 'salesId'>): Promise<void> {
  requireSecureApi();
  const { itemId, salesId } = sale;
  const result = await apiRequest<{ itemId?: number; salesId?: number; salesStatus?: string }>('/api/trades/reopen', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ itemId, salesId }),
  });
  if (result?.itemId !== itemId || result.salesId !== salesId || result.salesStatus !== 'ON_SALE') {
    throw new ApiError('판매 완료 취소 결과를 확인할 수 없어요.');
  }
}

export async function submitTradeReview(review: TradeReview): Promise<'saved' | 'already-reviewed'> {
  requireSecureApi();
  const reviewText = review.reviewText?.trim();
  try {
    const result = await apiRequest<{ evalId?: number; itemId?: number; newTrustScore?: number }>('/api/evaluations', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ ...review, reviewText: reviewText || undefined }),
    });
    if (!isId(result?.evalId) || result.itemId !== review.itemId || typeof result.newTrustScore !== 'number' ||
      !Number.isInteger(result.newTrustScore) || result.newTrustScore < 0 || result.newTrustScore > 100) {
      throw new ApiError('평가 저장 결과를 확인할 수 없어요.');
    }
    return 'saved';
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      const trades = await (review.memberTypeCode === 'SELLER' ? getMySales() : getMyPurchases()).catch(() => []);
      if (trades.some((trade) => trade.itemId === review.itemId && trade.evaluated)) return 'already-reviewed';
    }
    throw error;
  }
}
