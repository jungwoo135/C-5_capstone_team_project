import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProductImage from '../../components/product-image';
import { COLORS } from '../../constants/theme';
import { useChatMessages } from '../../hooks/use-chat-messages';
import { ApiError } from '../../services/api';
import { authErrorMessage } from '../../services/auth-service';
import { CHAT_MESSAGE_MAX_LENGTH, completeChatTrade, formatChatTime, getChatRooms, sendChatMessage, type ChatRoomSummary } from '../../services/chat-service';
import { getItem } from '../../services/item-service';
import { getMyPurchases, TEST_TRADE_REOPEN_ENABLED, type Purchase, type TradeRole } from '../../services/trade-service';

const statuses: Record<string, string> = { ON_SALE: '판매 중', RESERVED: '예약 중', SOLD: '판매 완료' };
const SALE_STATUS_POLL_MS = 3000;

function openTradeReview(itemId: number, role: TradeRole, title: string, price: number, image: string | null) {
  router.push({
    pathname: '/trade-review/[itemId]',
    params: { itemId: String(itemId), role, itemTitle: title, itemPrice: String(price), itemImage: image ?? undefined },
  });
}

export default function ChatRoomScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <ChatConversation key={roomId} roomId={Number(roomId)} />;
}

function ChatConversation({ roomId }: { roomId: number }) {
  const validRoom = Number.isSafeInteger(roomId) && roomId > 0;
  const focused = useIsFocused();
  const { room, messages, error, retry, append } = useChatMessages(roomId);
  const [summary, setSummary] = useState<ChatRoomSummary>();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const pending = useRef(false);
  const [confirmingTrade, setConfirmingTrade] = useState(false);
  const [completingTrade, setCompletingTrade] = useState(false);
  const [saleCompleted, setSaleCompleted] = useState(false);
  const [tradeError, setTradeError] = useState<string>();
  const [reviewPurchase, setReviewPurchase] = useState<Purchase | 'error' | null>();
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const tradePending = useRef(false);

  const salesStatus = saleCompleted ? 'SOLD' : summary?.salesStatus;
  const tradeClosed = salesStatus === 'SOLD';
  const buyerItemId = room?.myRole === 'BUYER' ? room.itemId : undefined;
  const readSummary = useCallback(async () => (await getChatRooms()).find((candidate) => candidate.roomId === roomId), [roomId]);
  const applySummary = useCallback((current: ChatRoomSummary | undefined) => {
    setSummary(current);
    if (current?.salesStatus === 'SOLD') setSaleCompleted(true);
    else if (TEST_TRADE_REOPEN_ENABLED && (current?.salesStatus === 'ON_SALE' || current?.salesStatus === 'RESERVED')) {
      setSaleCompleted(false);
      setReviewPurchase(undefined);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (!validRoom || (tradeClosed && !TEST_TRADE_REOPEN_ENABLED)) return;
    let active = true;
    let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    let statusPending = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (!active || !foreground || statusPending) return;
      statusPending = true;
      let stopPolling = false;
      try {
        const current = await readSummary();
        stopPolling = current?.salesStatus === 'SOLD' && !TEST_TRADE_REOPEN_ENABLED;
        if (active) applySummary(current);
      } catch (error) {
        stopPolling = error instanceof ApiError && [401, 403, 404].includes(error.status ?? 0);
        if (active && stopPolling) applySummary(undefined);
      } finally {
        statusPending = false;
        if (active && foreground && !stopPolling) timer = setTimeout(poll, SALE_STATUS_POLL_MS);
      }
    };

    const subscription = AppState.addEventListener('change', (state) => {
      foreground = state === 'active';
      clearTimeout(timer);
      if (foreground) void poll();
    });
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [applySummary, readSummary, tradeClosed, validRoom]));

  useEffect(() => {
    if (!focused || !tradeClosed || buyerItemId === undefined) return;
    let active = true;
    void getMyPurchases().then((purchases) => {
      if (active) setReviewPurchase(purchases.find((purchase) => purchase.itemId === buyerItemId && purchase.sellerId !== null) ?? null);
    }, () => {
      if (active) setReviewPurchase('error');
    });
    return () => { active = false; };
  }, [buyerItemId, focused, reviewAttempt, tradeClosed]);

  useEffect(() => {
    if (tradeClosed) Keyboard.dismiss();
  }, [tradeClosed]);

  const nickname = room ? summary?.partnerNickname || '채팅' : '채팅';
  const statusLabel = salesStatus ? statuses[salesStatus] : undefined;
  const canCompleteTrade = room?.myRole === 'SELLER' && (salesStatus === 'ON_SALE' || salesStatus === 'RESERVED');
  const closeTradeDialog = () => {
    if (!tradePending.current) setConfirmingTrade(false);
  };
  const finishTrade = async () => {
    if (!room || !summary || !canCompleteTrade || tradePending.current) return;
    tradePending.current = true;
    setCompletingTrade(true);
    setTradeError(undefined);
    try {
      await completeChatTrade(room);
      setSaleCompleted(true);
      setConfirmingTrade(false);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      const alreadySold = status === 409 || (!status &&
        (await getItem(String(room.itemId)).catch(() => null))?.salesStatus === 'SOLD');
      if (alreadySold) {
        setSaleCompleted(true);
        setConfirmingTrade(false);
      }
      setTradeError(alreadySold ? '이미 판매 완료된 물건이에요. 판매 내역에서 확인해 주세요.' : authErrorMessage(error));
      return;
    } finally {
      tradePending.current = false;
      setCompletingTrade(false);
    }
    openTradeReview(room.itemId, room.myRole, summary.itemTitle, summary.itemPrice, summary.itemImage);
  };
  const body = draft.trim();
  const canCompose = Boolean(room) && !tradeClosed;
  const canSend = canCompose && Boolean(body) && !sending;
  const send = async () => {
    if (!canSend || pending.current) return;
    pending.current = true;
    setSending(true);
    setSendError(undefined);
    try {
      const current = await readSummary();
      applySummary(current);
      if (!current || current.salesStatus === 'SOLD') return;
      const message = await sendChatMessage(roomId, body);
      append(message);
      setDraft('');
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setSaleCompleted(true);
      else setSendError(authErrorMessage(error));
    } finally {
      pending.current = false;
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/chat');
        }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <View style={styles.avatar}><Text style={styles.avatarText}>{Array.from(nickname)[0]}</Text></View>
        <Text accessibilityRole="header" style={styles.heading} numberOfLines={1}>{nickname}</Text>
      </View>

      {room && (
        <Pressable style={styles.product} accessibilityRole="button"
          accessibilityLabel={summary ? `${summary.itemTitle} 상품 상세 보기` : '상품 상세 보기'}
          onPress={() => router.dismissTo({ pathname: '/product/[id]', params: { id: String(room.itemId) } })}>
          <ProductImage uri={summary?.itemImage} style={styles.thumbnail} />
          <View style={styles.productCopy}>
            {statusLabel ? <Text style={styles.status}>{statusLabel}</Text> : null}
            <Text style={styles.itemTitle} numberOfLines={1}>{summary?.itemTitle ?? '거래 물건'}</Text>
            {summary && <Text style={styles.price}>{summary.itemPrice.toLocaleString('ko-KR')}원</Text>}
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
        </Pressable>
      )}
      {room && !tradeClosed && (
        <View style={styles.tradeActions}>
          <Pressable accessibilityRole="button" style={styles.tradeButton} onPress={() => {
            Keyboard.dismiss();
            router.push({ pathname: '/chat/[roomId]/places', params: { roomId: String(room.roomId) } });
          }}>
            <Ionicons name="location-outline" size={18} color={COLORS.primary} />
            <Text style={styles.action}>거래 장소 추천</Text>
          </Pressable>
          {canCompleteTrade && (
            <Pressable accessibilityRole="button" style={styles.tradeButton} onPress={() => {
              Keyboard.dismiss();
              setTradeError(undefined);
              setConfirmingTrade(true);
            }}>
              <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.primary} />
              <Text style={styles.action}>거래 완료</Text>
            </Pressable>
          )}
        </View>
      )}
      {room && tradeError && !confirmingTrade && (
        <Text accessibilityLiveRegion="polite" style={styles.tradeNotice}>{tradeError}</Text>
      )}

      <KeyboardAvoidingView style={styles.body} behavior="padding" automaticOffset>
        {error && (
          <View style={styles.feedback}>
            <Text style={styles.note}>{error.status === 401 ? '로그인 후 채팅할 수 있어요.' : authErrorMessage(error)}</Text>
            <Pressable accessibilityRole="button" onPress={error.status === 401 ? () => router.push('/') : retry}>
              <Text style={styles.action}>{error.status === 401 ? '로그인' : '다시 시도'}</Text>
            </Pressable>
          </View>
        )}
        <FlatList style={styles.body} contentContainerStyle={[styles.messages, !messages?.length && styles.emptyContent]}
          data={messages} inverted={Boolean(messages?.length)} keyExtractor={(message) => String(message.messageId)}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <View style={[styles.messageGroup, item.mine ? styles.outgoingGroup : styles.incomingGroup]}>
              <View style={[styles.bubble, item.mine ? styles.outgoing : styles.incoming]}>
                <Text style={styles.message}>{item.content}</Text>
              </View>
              <Text style={styles.messageTime}>{formatChatTime(item.createdAt)}</Text>
            </View>
          )}
          ListEmptyComponent={error ? undefined : (
            <View style={styles.empty}>
              {validRoom && messages === undefined ? <ActivityIndicator color={COLORS.primary} accessibilityLabel="메시지 불러오는 중" /> : (
                <>
                  <Ionicons name="chatbubble-ellipses-outline" size={29} color={COLORS.primary} />
                  <Text style={styles.emptyTitle}>{validRoom ? '아직 주고받은 메시지가 없어요' : '채팅방을 찾을 수 없어요'}</Text>
                </>
              )}
            </View>
          )} />

        {tradeClosed && room && (
          <View style={styles.footer}>
            <View style={styles.completedNotice}>
              <Ionicons name="checkmark-circle-outline" size={22} color={COLORS.primary} />
              <View style={styles.completedCopy}>
                <Text accessibilityLiveRegion="polite" style={styles.completedTitle}>
                  {reviewPurchase && reviewPurchase !== 'error' ? '거래가 완료됐어요' : '판매가 완료됐어요'}
                </Text>
                <Text style={styles.note}>채팅이 종료됐어요. 이전 대화는 계속 볼 수 있어요.</Text>
              </View>
            </View>
            {reviewPurchase === 'error' ? (
              <Pressable accessibilityRole="button" style={styles.reviewButton} onPress={() => {
                setReviewPurchase(undefined);
                setReviewAttempt((attempt) => attempt + 1);
              }}>
                <Text style={styles.confirmLabel}>리뷰 가능 여부 다시 확인</Text>
              </Pressable>
            ) : reviewPurchase?.evaluated ? (
              <Text style={styles.note}>이미 리뷰를 작성했어요.</Text>
            ) : reviewPurchase && (
              <Pressable accessibilityRole="button" style={styles.reviewButton} onPress={() => {
                openTradeReview(reviewPurchase.itemId, 'BUYER', reviewPurchase.title, reviewPurchase.price, reviewPurchase.itemImage);
              }}>
                <Text style={styles.confirmLabel}>리뷰 작성하기</Text>
              </Pressable>
            )}
          </View>
        )}
        {!tradeClosed && (
          <View style={styles.footer}>
            {sendError && <Text style={styles.note} accessibilityLiveRegion="polite">{sendError}</Text>}
            <View style={styles.composer}>
              <Pressable accessibilityRole="button" accessibilityLabel="파일 첨부" disabled style={styles.composerButton}>
                <Ionicons name="add" size={24} color={COLORS.muted} />
              </Pressable>
              <TextInput accessibilityLabel="메시지" placeholder="메시지를 입력해 주세요"
                placeholderTextColor={COLORS.muted} multiline maxLength={CHAT_MESSAGE_MAX_LENGTH} style={styles.input}
                value={draft} onChangeText={setDraft} editable={canCompose && !sending} />
              <Pressable accessibilityRole="button" accessibilityLabel="메시지 보내기" disabled={!canSend}
                accessibilityState={{ busy: sending }} style={[styles.composerButton, canSend && styles.sendActive]} onPress={send}>
                {sending ? <ActivityIndicator color={COLORS.primary} /> : (
                  <Ionicons name="send" size={19} color={canSend ? COLORS.white : COLORS.muted} />
                )}
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <Modal transparent animationType="fade" visible={confirmingTrade && Boolean(canCompleteTrade)} onRequestClose={closeTradeDialog}>
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={styles.dialogTitle}>거래를 완료할까요?</Text>
            <Text style={styles.dialogMessage}>
              {summary?.partnerNickname || '이 채팅방의 구매자'}님과의 거래로 기록됩니다. 완료하면 채팅이 종료됩니다.
              {!TEST_TRADE_REOPEN_ENABLED && ' 판매 상태를 되돌릴 수 없어요.'}
            </Text>
            {tradeError && <Text accessibilityLiveRegion="polite" style={styles.note}>{tradeError}</Text>}
            <View style={styles.dialogActions}>
              <Pressable accessibilityRole="button" disabled={completingTrade} style={styles.dialogButton} onPress={closeTradeDialog}>
                <Text style={styles.action}>취소</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={completingTrade} accessibilityState={{ busy: completingTrade }}
                style={[styles.dialogButton, styles.sendActive]} onPress={finishTrade}>
                <Text style={styles.confirmLabel}>{completingTrade ? '완료 처리 중…' : '거래 완료'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  avatar: {
    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
  },
  avatarText: { color: COLORS.primary, fontSize: 15, fontWeight: '800' },
  heading: { flex: 1, color: COLORS.text, fontSize: 19, fontWeight: '800' },
  product: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, marginHorizontal: 24, marginTop: 8,
    borderRadius: 16, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
  },
  thumbnail: { width: 58, height: 58, borderRadius: 10, backgroundColor: COLORS.surface },
  productCopy: { flex: 1, gap: 3 },
  status: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  price: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  tradeActions: { flexDirection: 'row', gap: 8, marginHorizontal: 24, marginTop: 8 },
  tradeButton: {
    flex: 1, minHeight: 44, paddingHorizontal: 8, gap: 6, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface,
  },
  tradeNotice: { paddingHorizontal: 24, paddingTop: 8, color: COLORS.primary, fontSize: 13 },
  body: { flex: 1 },
  messages: { padding: 24 },
  emptyContent: { flexGrow: 1, justifyContent: 'center' },
  messageGroup: { maxWidth: '86%', gap: 4, marginBottom: 12 },
  outgoingGroup: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  incomingGroup: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  outgoing: { backgroundColor: COLORS.primaryLight, borderBottomRightRadius: 5 },
  incoming: { backgroundColor: COLORS.surface, borderBottomLeftRadius: 5 },
  message: { color: COLORS.text, fontSize: 14, lineHeight: 20 },
  messageTime: { color: COLORS.muted, fontSize: 11, paddingHorizontal: 2 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12, gap: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  note: { color: COLORS.muted, fontSize: 12 },
  completedNotice: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 14, backgroundColor: COLORS.primaryLight,
  },
  completedCopy: { flex: 1, gap: 4 },
  completedTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  reviewButton: {
    minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary,
  },
  feedback: { paddingHorizontal: 24, paddingTop: 12, gap: 6 },
  action: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1, minHeight: 44, maxHeight: 112, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, color: COLORS.text, fontSize: 14, lineHeight: 21,
  },
  composerButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  sendActive: { backgroundColor: COLORS.primary },
  dialogBackdrop: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  dialog: { width: '100%', maxWidth: 360, borderRadius: 20, padding: 20, gap: 12, backgroundColor: COLORS.background },
  dialogTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  dialogMessage: { color: COLORS.text, fontSize: 14, lineHeight: 21 },
  dialogActions: { flexDirection: 'row', gap: 8 },
  dialogButton: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  confirmLabel: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
});
