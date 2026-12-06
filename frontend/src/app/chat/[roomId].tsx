import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProductImage from '../../components/product-image';
import { COLORS } from '../../constants/theme';
import { useChatMessages } from '../../hooks/use-chat-messages';
import { authErrorMessage } from '../../services/auth-service';
import { CHAT_MESSAGE_MAX_LENGTH, formatChatTime, getChatRooms, sendChatMessage, type ChatRoomSummary } from '../../services/chat-service';

const statuses: Record<string, string> = { ON_SALE: '판매 중', RESERVED: '예약 중', SOLD: '판매 완료' };

export default function ChatRoomScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <ChatConversation key={roomId} roomId={Number(roomId)} />;
}

function ChatConversation({ roomId }: { roomId: number }) {
  const validRoom = Number.isSafeInteger(roomId) && roomId > 0;
  const { room, messages, error, retry, append } = useChatMessages(roomId);
  const [summary, setSummary] = useState<ChatRoomSummary>();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const pending = useRef(false);

  useFocusEffect(useCallback(() => {
    if (!validRoom) return;
    let active = true;
    void getChatRooms().then((rooms) => {
      if (active) setSummary(rooms.find((candidate) => candidate.roomId === roomId));
    }, () => undefined);
    return () => { active = false; };
  }, [roomId, validRoom]));

  const nickname = room ? summary?.partnerNickname || '채팅' : '채팅';
  const statusLabel = summary && statuses[summary.salesStatus];
  const body = draft.trim();
  const canSend = Boolean(room && body) && !sending;
  const send = async () => {
    if (!canSend || pending.current) return;
    pending.current = true;
    setSending(true);
    setSendError(undefined);
    try {
      const message = await sendChatMessage(roomId, body);
      append(message);
      setDraft('');
    } catch (error) {
      setSendError(authErrorMessage(error));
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

        <View style={styles.footer}>
          {sendError && <Text style={styles.note} accessibilityLiveRegion="polite">{sendError}</Text>}
          <View style={styles.composer}>
            <Pressable accessibilityRole="button" accessibilityLabel="파일 첨부" disabled style={styles.composerButton}>
              <Ionicons name="add" size={24} color={COLORS.muted} />
            </Pressable>
            <TextInput accessibilityLabel="메시지" placeholder="메시지를 입력해 주세요"
              placeholderTextColor={COLORS.muted} multiline maxLength={CHAT_MESSAGE_MAX_LENGTH} style={styles.input}
              value={draft} onChangeText={setDraft} editable={Boolean(room) && !sending} />
            <Pressable accessibilityRole="button" accessibilityLabel="메시지 보내기" disabled={!canSend}
              accessibilityState={{ busy: sending }} style={[styles.composerButton, canSend && styles.sendActive]} onPress={send}>
              {sending ? <ActivityIndicator color={COLORS.primary} /> : (
                <Ionicons name="send" size={19} color={canSend ? COLORS.white : COLORS.muted} />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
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
});
