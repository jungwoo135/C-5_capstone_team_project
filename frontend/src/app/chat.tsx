import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import BottomNavigation from '../components/BottomNavigation';
import { COLORS } from '../constants/theme';
import { useRegistrationAccess } from '../hooks/use-registration-access';
import { ApiError } from '../services/api';
import { formatChatTime, getChatRooms, type ChatRoomSummary } from '../services/chat-service';

export default function ChatScreen() {
  const { openRegistration } = useRegistrationAccess();
  const focused = useIsFocused();
  const [rooms, setRooms] = useState<ChatRoomSummary[]>();
  const [error, setError] = useState<'guest' | 'network'>();
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!focused) return;
    let active = true;
    void getChatRooms().then((rooms) => {
      if (!active) return;
      setRooms(rooms);
      setError(undefined);
    }, (error) => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) {
        setRooms(undefined);
        setError('guest');
      } else setError('network');
    }).finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [attempt, focused]);

  const refresh = () => {
    setRefreshing(true);
    setError(undefined);
    setAttempt((current) => current + 1);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>채팅</Text>
      </View>

      <FlatList style={styles.body} contentContainerStyle={styles.content} data={rooms}
        keyExtractor={(room) => String(room.roomId)} refreshing={refreshing} onRefresh={refresh}
        ListHeaderComponent={error === 'network' ? (
          <View style={styles.empty}>
            <Text style={styles.title}>채팅 목록을 불러오지 못했어요</Text>
            <Pressable accessibilityRole="button" style={styles.browse} onPress={refresh}>
              <Text style={styles.action}>다시 시도</Text>
            </Pressable>
          </View>
        ) : undefined}
        renderItem={({ item: room }) => {
          const time = formatChatTime(room.lastMessageAt);
          return (
            <Pressable accessibilityRole="button" style={styles.roomCard}
              accessibilityLabel={`${room.partnerNickname}, ${room.itemTitle}${room.unreadCount ? `, 안 읽은 메시지 ${room.unreadCount}개` : ''}`}
              onPress={() => router.push({ pathname: '/chat/[roomId]', params: { roomId: String(room.roomId) } })}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{Array.from(room.partnerNickname)[0]}</Text>
              </View>
              <View style={styles.roomCopy}>
                <Text style={styles.partnerName} numberOfLines={1}>{room.partnerNickname}</Text>
                <Text style={styles.itemName} numberOfLines={1}>{room.itemTitle}</Text>
                <Text style={styles.note} numberOfLines={1}>{room.lastMessage ?? '아직 주고받은 메시지가 없어요.'}</Text>
              </View>
              <View style={styles.roomMeta}>
                {time ? <Text style={styles.time}>{time}</Text> : null}
                {room.unreadCount > 0 ? (
                  <Text style={styles.unread}>{room.unreadCount > 99 ? '99+' : room.unreadCount}</Text>
                ) : null}
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={error === 'network' ? undefined : rooms === undefined && error === undefined ? (
          <ActivityIndicator style={styles.loading} color={COLORS.primary} accessibilityLabel="채팅 목록 불러오는 중" />
        ) : (
          <View style={styles.empty}>
            <View style={styles.icon}><Ionicons name="chatbubbles-outline" size={29} color={COLORS.primary} /></View>
            <Text style={styles.title}>{error === 'guest' ? '로그인 후 채팅할 수 있어요' : '아직 시작한 채팅이 없어요'}</Text>
            {error !== 'guest' && <Text style={styles.note}>상품 상세에서 판매자에게 문의할 수 있어요.</Text>}
            <Pressable accessibilityRole="button" style={styles.browse}
              onPress={() => error === 'guest' ? router.push('/') : router.navigate('/home')}>
              <Text style={styles.action}>{error === 'guest' ? '로그인' : '물건 둘러보기'}</Text>
              <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
            </Pressable>
          </View>
        )} />

      <BottomNavigation activeTab="chat" onRegister={openRegistration} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 64, justifyContent: 'center', paddingHorizontal: 24 },
  heading: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  body: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  empty: { alignItems: 'center', padding: 20, gap: 10, borderRadius: 18, backgroundColor: COLORS.surface },
  icon: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginBottom: 2,
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  note: { color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  browse: { minHeight: 44, alignItems: 'center', flexDirection: 'row', gap: 4 },
  action: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  loading: { marginTop: 20 },
  roomCard: {
    minHeight: 88, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white,
    marginBottom: 10,
  },
  avatar: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: COLORS.primary, fontSize: 17, fontWeight: '800' },
  roomCopy: { flex: 1, gap: 3 },
  partnerName: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  itemName: { color: COLORS.text, fontSize: 12 },
  roomMeta: { alignItems: 'flex-end', alignSelf: 'flex-start', gap: 5 },
  time: { color: COLORS.muted, fontSize: 11 },
  unread: {
    minWidth: 20, textAlign: 'center', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 10,
    color: COLORS.white, backgroundColor: COLORS.primary, fontSize: 11, fontWeight: '700', overflow: 'hidden',
  },
});
