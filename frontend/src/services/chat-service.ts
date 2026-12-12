import { ApiError, apiRequest, requireSecureApi } from './api';

export const CHAT_MESSAGE_MAX_LENGTH = 1000;
export const CHAT_BATCH_SIZE = 200;

export interface ChatRoom {
  roomId: number;
  itemId: number;
  myRole: 'SELLER' | 'BUYER';
}

export interface ChatRoomSummary extends ChatRoom {
  itemTitle: string;
  itemPrice: number;
  itemImage: string | null;
  salesStatus: string;
  partnerNickname: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface ChatMessage {
  messageId: number;
  mine: boolean;
  content: string;
  createdAt: string;
}

export interface ChatPlace {
  placeId: number;
  placeType: 'POLICE' | 'CCTV';
  placeName: string;
  address: string | null;
  distanceM: number;
}

export interface ChatPlaceRecommendations {
  roomId: number;
  ready: boolean;
  mySubmitted: boolean;
  partnerSubmitted: boolean;
  radiusM: number;
  places: ChatPlace[];
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isRoom(value: unknown): value is ChatRoom {
  if (!value || typeof value !== 'object') return false;
  const room = value as Partial<ChatRoom>;
  return isId(room.roomId) && isId(room.itemId) && (room.myRole === 'SELLER' || room.myRole === 'BUYER');
}

function isRoomSummary(value: unknown): value is ChatRoomSummary {
  if (!isRoom(value)) return false;
  const room = value as Partial<ChatRoomSummary>;
  return typeof room.itemTitle === 'string' && typeof room.itemPrice === 'number' && Number.isFinite(room.itemPrice) &&
    (room.itemImage === null || typeof room.itemImage === 'string') && typeof room.salesStatus === 'string' &&
    typeof room.partnerNickname === 'string' && (room.lastMessage === null || typeof room.lastMessage === 'string') &&
    (room.lastMessageAt === null || typeof room.lastMessageAt === 'string') &&
    typeof room.unreadCount === 'number' && Number.isSafeInteger(room.unreadCount) && room.unreadCount >= 0;
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<ChatMessage>;
  return isId(message.messageId) && typeof message.mine === 'boolean' &&
    typeof message.content === 'string' && typeof message.createdAt === 'string';
}

function isChatPlace(value: unknown): value is ChatPlace {
  if (!value || typeof value !== 'object') return false;
  const place = value as Partial<ChatPlace>;
  return isId(place.placeId) && (place.placeType === 'POLICE' || place.placeType === 'CCTV') &&
    typeof place.placeName === 'string' && (place.address === null || typeof place.address === 'string') &&
    typeof place.distanceM === 'number' && Number.isFinite(place.distanceM) && place.distanceM >= 0;
}

function chatRequest<T>(endpoint = '', options?: RequestInit & { skipBody?: boolean }) {
  requireSecureApi();
  return apiRequest<T>(`/api/chats${endpoint}`, { ...options, credentials: 'include' });
}

export async function openChat(itemId: number | string): Promise<ChatRoom> {
  const id = Number(itemId);
  if (!isId(id)) throw new ApiError('상품을 찾을 수 없어요.');
  const room = await chatRequest<unknown>('', { method: 'POST', body: JSON.stringify({ itemId: id }) });
  if (!isRoom(room) || room.itemId !== id) throw new ApiError('채팅방 정보를 확인할 수 없어요.');
  return room;
}

export async function getChatRooms(): Promise<ChatRoomSummary[]> {
  const result = await chatRequest<{ rooms?: unknown }>();
  if (!Array.isArray(result?.rooms) || !result.rooms.every(isRoomSummary)) {
    throw new ApiError('채팅 목록을 읽을 수 없어요.');
  }
  return result.rooms;
}

export async function getChatMessages(roomId: number, after?: number) {
  const page = await chatRequest<{ room?: unknown; messages?: unknown; lastMessageId?: unknown }>(
    `/${roomId}/messages?limit=${CHAT_BATCH_SIZE}${after === undefined ? '' : `&after=${after}`}`
  );
  if (!isRoom(page?.room) || page.room.roomId !== roomId || !Array.isArray(page.messages) || !page.messages.every(isMessage) ||
    !(page.lastMessageId === 0 || isId(page.lastMessageId))) {
    throw new ApiError('메시지를 불러올 수 없어요.');
  }
  return { room: page.room, messages: page.messages, lastMessageId: page.lastMessageId };
}

export async function sendChatMessage(roomId: number, content: string): Promise<ChatMessage> {
  const message = await chatRequest<unknown>(`/${roomId}/messages`, {
    method: 'POST', body: JSON.stringify({ content }),
  });
  if (!isMessage(message) || !message.mine) throw new ApiError('메시지 전송 결과를 확인할 수 없어요.');
  return message;
}

export function markChatRead(roomId: number) {
  return chatRequest<void>(`/${roomId}/read`, { method: 'POST', skipBody: true });
}

export async function completeChatTrade(room: ChatRoom): Promise<void> {
  const result = await chatRequest<{ roomId?: number; itemId?: number; salesStatus?: string }>(`/${room.roomId}/complete`, {
    method: 'POST',
  });
  if (result?.roomId !== room.roomId || result.itemId !== room.itemId || result.salesStatus !== 'SOLD') {
    throw new ApiError('거래 완료 결과를 확인할 수 없어요.');
  }
}

export async function submitChatLocation(roomId: number, latitude: number, longitude: number): Promise<void> {
  const result = await chatRequest<{ roomId?: number; partnerSubmitted?: boolean }>(`/${roomId}/location`, {
    method: 'POST', body: JSON.stringify({ latitude, longitude }),
  });
  if (result?.roomId !== roomId || typeof result.partnerSubmitted !== 'boolean') {
    throw new ApiError('위치 제출 결과를 확인할 수 없어요.');
  }
}

export async function getChatPlaces(roomId: number, radiusM: number): Promise<ChatPlaceRecommendations> {
  const result = await chatRequest<Partial<ChatPlaceRecommendations>>(`/${roomId}/places?radius=${radiusM}`);
  if (result?.roomId !== roomId || typeof result.ready !== 'boolean' || typeof result.mySubmitted !== 'boolean' ||
    typeof result.partnerSubmitted !== 'boolean' || result.radiusM !== radiusM ||
    !Array.isArray(result.places) || !result.places.every(isChatPlace)) {
    throw new ApiError('거래 장소 추천을 읽을 수 없어요.');
  }
  return result as ChatPlaceRecommendations;
}

const timeFormatter = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit' });

export function formatChatTime(value: string | null) {
  if (!value) return '';
  // The API stores Seoul wall time and omits the offset.
  const iso = value.replace(' ', 'T');
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+09:00`);
  return Number.isNaN(date.getTime()) ? '' : timeFormatter.format(date);
}
