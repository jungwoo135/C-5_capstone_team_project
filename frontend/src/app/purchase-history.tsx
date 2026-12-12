import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ScreenHeader from '../components/screen-header';
import TradeHistoryCard from '../components/trade-history-card';
import { COLORS } from '../constants/theme';
import { ApiError } from '../services/api';
import { getMyPurchases, type Purchase } from '../services/trade-service';

const PAGE_SIZE = 3;
const periods = [
  { key: 'all', label: '전체 기간' },
  { key: 'recent', label: '최근 3개월' },
] as const;
type Period = typeof periods[number]['key'];

function recentCutoff() {
  const seoulToday = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const year = seoulToday.getUTCFullYear();
  const month = seoulToday.getUTCMonth() - 3;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(seoulToday.getUTCDate(), lastDay);
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

export default function PurchaseHistoryScreen() {
  const [result, setResult] = useState<Purchase[] | 'error' | 'guest'>();
  const [attempt, setAttempt] = useState(0);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [period, setPeriod] = useState<Period>('all');
  const [periodOpen, setPeriodOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    void getMyPurchases().then(
      (purchases) => { if (active) setResult(purchases); },
      (error) => {
        if (active) setResult(error instanceof ApiError && error.status === 401 ? 'guest' : 'error');
      },
    );
    return () => { active = false; };
  }, [attempt, isFocused]);

  const purchases = Array.isArray(result) ? result : [];
  const cutoff = period === 'recent' ? recentCutoff() : '';
  const inPeriod = purchases.filter(({ tradedAt }) => tradedAt.slice(0, 10) >= cutoff);
  const filtered = reviewOnly ? inPeriod.filter(({ evaluated, sellerId }) => !evaluated && sellerId !== null) : inPeriod;
  const olderCount = filtered.length - limit;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: '구매 내역' }} />
      <StatusBar style="dark" />
      <ScreenHeader title="구매 내역" fallbackHref="/profile" />
      <FlatList data={filtered.slice(0, limit)} keyExtractor={({ purchaseId }) => String(purchaseId)}
        renderItem={({ item }) => <PurchaseCard purchase={item} />}
        contentContainerStyle={styles.content}
        ListHeaderComponent={(
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={styles.title}>이웃에게 받은 새 쓰임</Text>
            {Array.isArray(result) && (
              <>
                <Text style={styles.muted}>
                  {reviewOnly ? `후기를 기다리는 구매 ${filtered.length}개` : `전체 ${purchases.length}개 · 최근 구매부터 보여드려요.`}
                </Text>
                <View style={styles.filters}>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: !reviewOnly }}
                    style={[styles.filter, !reviewOnly && styles.selectedFilter]} onPress={() => {
                      setReviewOnly(false);
                      setLimit(PAGE_SIZE);
                    }}>
                    <Text style={[styles.filterLabel, !reviewOnly && styles.selectedFilterLabel]}>전체 {inPeriod.length}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: reviewOnly }}
                    style={[styles.filter, reviewOnly && styles.selectedFilter]} onPress={() => {
                      setReviewOnly(true);
                      setLimit(PAGE_SIZE);
                    }}>
                    <Text style={[styles.filterLabel, reviewOnly && styles.selectedFilterLabel]}>후기 관리</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="구매 기간 선택"
                    accessibilityState={{ expanded: periodOpen }} style={styles.filter}
                    onPress={() => setPeriodOpen((current) => !current)}>
                    <Text style={styles.filterLabel}>{period === 'all' ? '전체 기간' : '최근 3개월'}</Text>
                    <Ionicons name={periodOpen ? 'chevron-up' : 'chevron-down'} size={12} color={COLORS.muted} />
                  </Pressable>
                </View>
                {periodOpen && (
                  <View style={styles.filters}>
                    {periods.map(({ key, label }) => (
                      <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === period }}
                        style={[styles.filter, key === period && styles.selectedFilter]} onPress={() => {
                          setPeriod(key);
                          setPeriodOpen(false);
                          setLimit(PAGE_SIZE);
                        }}>
                        <Text style={[styles.filterLabel, key === period && styles.selectedFilterLabel]}>{label}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        )}
        ListEmptyComponent={result === undefined ? (
          <ActivityIndicator color={COLORS.primary} accessibilityLabel="구매 내역 불러오는 중" />
        ) : result === 'error' ? (
          <View style={styles.empty}>
            <Text style={styles.muted}>구매 내역을 불러오지 못했어요.</Text>
            <Pressable accessibilityRole="button" onPress={() => {
              setResult(undefined);
              setAttempt((current) => current + 1);
            }}>
              <Text style={styles.actionLabel}>다시 시도</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.muted}>
            {result === 'guest' ? '로그인 후 구매 내역을 볼 수 있어요.' : reviewOnly
              ? '후기를 작성할 구매 내역이 없어요.' : '해당 기간에 구매한 물건이 없어요.'}
          </Text>
        )}
        ListFooterComponent={olderCount > 0 ? (
          <Pressable accessibilityRole="button" style={styles.more} onPress={() => setLimit((current) => current + PAGE_SIZE)}>
            <Text style={styles.actionLabel}>이전 구매 {olderCount}개 더 보기</Text>
            <Ionicons name="chevron-down" size={16} color={COLORS.primary} />
          </Pressable>
        ) : undefined}
      />
    </SafeAreaView>
  );
}

function PurchaseCard({ purchase }: { purchase: Purchase }) {
  const metadata = [purchase.tradedAt.slice(0, 10).replaceAll('-', '.'), purchase.sellerNickname].filter(Boolean).join(' · ');
  const canReview = !purchase.evaluated && purchase.sellerId !== null;

  return (
    <TradeHistoryCard item={purchase} status="거래 완료" metadata={metadata} actions={[
      {
        label: '거래 상세',
        onPress: () => router.push({ pathname: '/product/[id]', params: { id: String(purchase.itemId) } }),
      },
      {
        label: purchase.evaluated ? '평가 완료' : '후기 작성',
        primary: canReview,
        onPress: canReview ? () => router.push({
          pathname: '/trade-review/[itemId]',
          params: {
            itemId: String(purchase.itemId),
            role: 'BUYER',
            itemTitle: purchase.title,
            itemPrice: String(purchase.price),
            itemImage: purchase.itemImage ?? undefined,
          },
        }) : undefined,
      },
    ]} />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  intro: { gap: 8, marginBottom: 12 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  muted: { color: COLORS.muted, fontSize: 13 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  filter: {
    minHeight: 30, paddingHorizontal: 12, borderRadius: 16, backgroundColor: COLORS.surface,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  selectedFilter: { backgroundColor: COLORS.primaryLight },
  filterLabel: { color: COLORS.muted, fontSize: 12 },
  selectedFilterLabel: { color: COLORS.primary, fontWeight: '700' },
  empty: { gap: 10 },
  more: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionLabel: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
});
