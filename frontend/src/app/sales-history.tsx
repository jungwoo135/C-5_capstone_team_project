import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenHeader from '../components/screen-header';
import TradeHistoryCard from '../components/trade-history-card';
import { COLORS } from '../constants/theme';
import { ApiError } from '../services/api';
import { authErrorMessage } from '../services/auth-service';
import { getMyItems, MY_ITEMS_LIMIT, type Item } from '../services/item-service';
import { getMySales, reopenTestTrade, TEST_TRADE_REOPEN_ENABLED, type Sale } from '../services/trade-service';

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

export default function SalesHistoryScreen() {
  const [filter, setFilter] = useState<(typeof filters)[number]['key']>('all');
  const [result, setResult] = useState<Item[] | 'error' | 'guest'>();
  const [sales, setSales] = useState<Sale[] | 'error'>();
  const [attempt, setAttempt] = useState(0);
  const [reopeningItem, setReopeningItem] = useState<number>();
  const reopening = useRef(false);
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
    void getMySales().then(
      (records) => { if (active) setSales(records); },
      () => { if (active) setSales('error'); },
    );
    return () => { active = false; };
  }, [attempt, isFocused]);

  const reopen = async (sale: Sale) => {
    if (reopening.current) return;
    reopening.current = true;
    setReopeningItem(sale.itemId);
    try {
      await reopenTestTrade(sale);
      setResult((current) => Array.isArray(current) ? current.map((item) =>
        String(item.itemId) === String(sale.itemId) ? { ...item, salesStatus: 'ON_SALE' } : item
      ) : current);
      setSales((current) => Array.isArray(current) ? current.filter((record) => record.salesId !== sale.salesId) : current);
      setFilter((current) => current === 'sold' ? 'active' : current);
    } catch (error) {
      Alert.alert('판매 완료 취소 실패', authErrorMessage(error));
    } finally {
      reopening.current = false;
      setReopeningItem(undefined);
      setAttempt((current) => current + 1);
    }
  };

  const confirmReopen = (sale: Sale) => {
    Alert.alert('판매 완료를 취소할까요?', '테스트 거래의 판매·구매 기록을 취소하고 물품을 판매 중으로 돌려요.', [
      { text: '닫기', style: 'cancel' },
      { text: '판매 완료 취소', style: 'destructive', onPress: () => void reopen(sale) },
    ]);
  };

  const items = Array.isArray(result) ? result : [];
  const lists = {
    all: items,
    active: items.filter(({ salesStatus }) => salesStatus === 'ON_SALE' || salesStatus === 'RESERVED'),
    sold: items.filter(({ salesStatus }) => salesStatus === 'SOLD'),
  };
  const emptyMessage = filters.find(({ key }) => key === filter)?.empty;
  const salesByItem = new Map<string, Sale>();
  if (Array.isArray(sales)) {
    for (const sale of sales) {
      const key = String(sale.itemId);
      if (!salesByItem.has(key)) salesByItem.set(key, sale);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ScreenHeader title="판매 내역" fallbackHref="/profile" />

      <FlatList
        data={lists[filter]}
        keyExtractor={(item) => String(item.itemId)}
        renderItem={({ item }) => (
          <SalesCard item={item} sale={salesByItem.get(String(item.itemId))} reopeningItem={reopeningItem}
            onReopen={TEST_TRADE_REOPEN_ENABLED ? confirmReopen : undefined} />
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
                {sales === 'error' && lists.sold.length > 0 && filter !== 'active' && (
                  <Pressable accessibilityRole="button" onPress={() => setAttempt((current) => current + 1)}>
                    <Text style={styles.actionLabel}>평가 상태 다시 불러오기</Text>
                  </Pressable>
                )}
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
    </SafeAreaView>
  );
}

function SalesCard({ item, sale, reopeningItem, onReopen }: {
  item: Item; sale?: Sale; reopeningItem?: number; onReopen?: (sale: Sale) => void;
}) {
  const sold = item.salesStatus === 'SOLD';
  const status = statuses[item.salesStatus ?? ''];
  const metadata = [
    item.location,
    item.createdAt?.split('T')[0],
    item.aiPhotoVerified ? 'AI 사진 인증' : undefined,
  ].filter(Boolean).join(' · ');
  const canReview = sale?.buyerId != null && !sale.evaluated;
  const firstAction = onReopen && sale
    ? {
        label: reopeningItem === sale.itemId ? '취소 중…' : '판매 완료 취소',
        onPress: reopeningItem === undefined ? () => onReopen(sale) : undefined,
      }
    : { label: '거래 상세' };

  return (
    <TradeHistoryCard item={item} status={status} metadata={metadata} actions={sold
      ? [firstAction, {
          label: sale?.evaluated ? '평가 완료' : '후기 작성',
          primary: canReview,
          onPress: canReview ? () => router.push({
            pathname: '/trade-review/[itemId]',
            params: {
              itemId: String(item.itemId),
              role: 'SELLER',
              itemTitle: item.title,
              itemPrice: String(item.price),
              itemImage: item.itemImage ?? undefined,
            },
          }) : undefined,
        }]
      : [{
          label: '수정하기',
          onPress: () => router.push({ pathname: '/register', params: { editItemId: String(item.itemId) } }),
        }]}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  intro: { gap: 8, marginBottom: 12 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  muted: { color: COLORS.muted, fontSize: 13 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  filter: { minHeight: 30, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 16, backgroundColor: COLORS.surface },
  selectedFilter: { backgroundColor: COLORS.primaryLight },
  filterLabel: { color: COLORS.muted, fontSize: 12 },
  selectedFilterLabel: { color: COLORS.primary, fontWeight: '700' },
  actionLabel: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  empty: { gap: 10 },
});
