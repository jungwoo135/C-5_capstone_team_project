import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProductImage from '../components/product-image';
import { COLORS } from '../constants/theme';
import { ApiError } from '../services/api';
import { getMyItems, MY_ITEMS_LIMIT, type Item } from '../services/item-service';

const filters = [
  { key: 'all', label: '전체', empty: '아직 등록한 물품이 없어요.' },
  { key: 'active', label: '판매 중', empty: '판매 중인 물품이 없어요.' },
  { key: 'sold', label: '판매 완료', empty: '판매 완료된 물품이 없어요.' },
] as const;

const statuses: Record<string, string> = {
  ON_SALE: '판매 중',
  RESERVED: '예약 중',
  SOLD: '판매 완료',
};

type TestStatus = 'ON_SALE' | 'SOLD';
type StatusChange = { item: Item; status: TestStatus };

export default function SalesHistoryScreen() {
  const [filter, setFilter] = useState<(typeof filters)[number]['key']>('all');
  const [result, setResult] = useState<Item[] | 'error' | 'guest'>();
  const [attempt, setAttempt] = useState(0);
  const [statusChange, setStatusChange] = useState<StatusChange>();
  const [testChanges, setTestChanges] = useState<Record<string, StatusChange>>({});
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    void getMyItems().then(
      (items) => { if (active) setResult(items); },
      (error) => {
        if (active) setResult(error instanceof ApiError && error.status === 401 ? 'guest' : 'error');
      }
    );
    return () => { active = false; };
  }, [attempt, isFocused]);

  const items = Array.isArray(result) ? result.map((item) => {
    const preview = testChanges[String(item.itemId)];
    const salesStatus = preview && preview.item.salesStatus === item.salesStatus ? preview.status : item.salesStatus;
    return { item, salesStatus };
  }) : [];
  const lists = {
    all: items,
    active: items.filter(({ salesStatus }) => salesStatus === 'ON_SALE' || salesStatus === 'RESERVED'),
    sold: items.filter(({ salesStatus }) => salesStatus === 'SOLD'),
  };
  const emptyMessage = filters.find(({ key }) => key === filter)?.empty;
  const closeStatusDialog = () => setStatusChange(undefined);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/profile');
          }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>판매 내역</Text>
      </View>

      <FlatList
        data={lists[filter]}
        keyExtractor={({ item }) => String(item.itemId)}
        renderItem={({ item: { item, salesStatus } }) => (
          <SalesCard item={item} salesStatus={salesStatus}
            onStatusChange={(status) => setStatusChange({ item, status })} />
        )}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={styles.title}>새 쓰임을 기다리는 물건</Text>
            {Array.isArray(result) && (
              <>
                <Text style={styles.muted}>
                  {items.length === MY_ITEMS_LIMIT ? '최근' : '전체'} {items.length}개 · 판매 중 {lists.active.length} · 완료 {lists.sold.length}
                </Text>
                <View style={styles.filters}>
                  {filters.map(({ key, label }) => (
                    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: filter === key }}
                      style={[styles.filter, filter === key && styles.selectedFilter]} onPress={() => setFilter(key)}>
                      <Text style={[styles.filterLabel, filter === key && styles.selectedFilterLabel]}>
                        {label} {lists[key].length}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          result === undefined ? (
            <ActivityIndicator color={COLORS.primary} accessibilityLabel="판매 내역 불러오는 중" />
          ) : result === 'error' ? (
            <View style={styles.empty}>
              <Text style={styles.muted}>판매 내역을 불러오지 못했어요.</Text>
              <Pressable accessibilityRole="button" onPress={() => {
                setResult(undefined);
                setAttempt((current) => current + 1);
              }}>
                <Text style={styles.actionLabel}>다시 시도</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.muted}>{result === 'guest' ? '로그인 후 판매 내역을 볼 수 있어요.' : emptyMessage}</Text>
          )
        }
      />
      <Modal transparent animationType="fade" visible={Boolean(statusChange)} onRequestClose={closeStatusDialog}>
        {statusChange && (
          <View style={styles.dialogBackdrop}>
            <View style={styles.dialog} accessibilityViewIsModal>
              <Text accessibilityRole="header" style={styles.heading}>상태 변경</Text>
              <Text style={styles.dialogMessage}>
                ‘{statusChange.item.title}’의 상태를 {statusChange.status === 'SOLD' ? '판매 완료로' : '판매 중으로'} 바꿀까요?
              </Text>
              <Text style={styles.muted}>테스트용 변경은 이 화면에서만 적용돼요.</Text>
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" style={[styles.action, styles.dialogAction]} onPress={closeStatusDialog}>
                  <Text style={styles.actionLabel}>취소</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[styles.action, styles.dialogAction, styles.confirmAction]}
                  onPress={() => {
                    setTestChanges((current) => ({ ...current, [String(statusChange.item.itemId)]: statusChange }));
                    closeStatusDialog();
                  }}>
                  <Text style={styles.confirmLabel}>확인</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

function SalesCard({ item, salesStatus, onStatusChange }: {
  item: Item;
  salesStatus?: string;
  onStatusChange: (status: TestStatus) => void;
}) {
  const sold = salesStatus === 'SOLD';
  const canChangeStatus = sold || salesStatus === 'ON_SALE';
  const status = statuses[salesStatus ?? ''];
  const metadata = [
    item.location,
    item.createdAt?.split('T')[0],
    item.aiPhotoVerified ? 'AI 사진 인증' : undefined,
  ].filter(Boolean).join(' · ');

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title} 상품 상세 보기`}
        style={styles.cardSummary}
        onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(item.itemId) } })}>
        <ProductImage uri={item.itemImage} style={styles.thumbnail} />
        <View style={styles.cardCopy}>
          {status ? <Text style={styles.status}>{status}{salesStatus !== item.salesStatus && ' · 테스트'}</Text> : null}
          <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.price}>{item.price.toLocaleString('ko-KR')}원</Text>
          {metadata ? <Text style={styles.metadata} numberOfLines={1}>{metadata}</Text> : null}
        </View>
      </Pressable>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={sold || item.salesStatus === 'SOLD'} style={styles.action}
          onPress={() => router.push({ pathname: '/register', params: { editItemId: String(item.itemId) } })}>
          <Text style={styles.actionLabel}>{sold ? '거래 상세' : '수정하기'}</Text>
        </Pressable>
        {sold && (
          <Pressable accessibilityRole="button" disabled style={styles.action}>
            <Text style={styles.actionLabel}>후기 보기</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" disabled={!canChangeStatus} style={styles.action}
          onPress={() => onStatusChange(sold ? 'ON_SALE' : 'SOLD')}>
          <Text style={styles.actionLabel}>상태 변경</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  intro: { gap: 8, marginBottom: 12 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  muted: { color: COLORS.muted, fontSize: 13 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  filter: { minHeight: 30, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 16, backgroundColor: COLORS.surface },
  selectedFilter: { backgroundColor: COLORS.primaryLight },
  filterLabel: { color: COLORS.muted, fontSize: 12 },
  selectedFilterLabel: { color: COLORS.primary, fontWeight: '700' },
  card: {
    padding: 11, marginBottom: 12, gap: 10, borderRadius: 16,
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
  },
  cardSummary: { flexDirection: 'row', gap: 12 },
  thumbnail: { width: 76, height: 76, borderRadius: 12, backgroundColor: COLORS.surface },
  cardCopy: { flex: 1, gap: 4 },
  status: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  price: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  metadata: { color: COLORS.muted, fontSize: 11 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 34, borderRadius: 18, backgroundColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center' },
  actionLabel: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  empty: { gap: 10 },
  dialogBackdrop: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  dialog: { width: '100%', maxWidth: 360, padding: 20, gap: 12, borderRadius: 20, backgroundColor: '#FAF7F2' },
  dialogMessage: { color: COLORS.text, fontSize: 15, lineHeight: 22 },
  dialogAction: { minHeight: 44 },
  confirmAction: { backgroundColor: COLORS.primary },
  confirmLabel: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
});
