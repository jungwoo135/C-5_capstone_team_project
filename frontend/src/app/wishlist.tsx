import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProductImage from '../components/product-image';
import SearchSortSheet from '../components/search-sort-sheet';
import { COLORS } from '../constants/theme';
import { useWishlist } from '../hooks/use-wishlist';
import { authErrorMessage } from '../services/auth-service';
import { getItem, type Item } from '../services/item-service';
import { ITEM_SORT_LABELS } from '../services/item-sort';
import type { WishlistItem } from '../services/wishlist-service';

const PAGE_SIZE = 4;
const DETAIL_BATCH_SIZE = 6;
const sortLabels = { recent: '최근 저장순', priceLow: ITEM_SORT_LABELS.priceLow, priceHigh: ITEM_SORT_LABELS.priceHigh };
type WishlistSort = keyof typeof sortLabels;

const statuses: Record<string, string> = { ON_SALE: '판매 중', RESERVED: '예약 중', SOLD: '판매 완료' };

export default function WishlistScreen() {
  const { items, loading, error, changingId, refresh, toggle } = useWishlist();
  const [category, setCategory] = useState<string>();
  const [sort, setSort] = useState<WishlistSort>('recent');
  const [sortOpen, setSortOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const cache = useRef(new Map<string, Item>());
  const [details, setDetails] = useState<Record<string, Item>>({});

  useFocusEffect(useCallback(() => {
    let active = true;
    const missing = items?.map((item) => String(item.itemId)).filter((id) => !cache.current.has(id)) ?? [];
    const loadDetails = async () => {
      for (let i = 0; active && i < missing.length; i += DETAIL_BATCH_SIZE) {
        const batch = missing.slice(i, i + DETAIL_BATCH_SIZE);
        const results = await Promise.allSettled(batch.map((id) => getItem(id)));
        if (!active) return;
        for (const result of results) {
          if (result.status === 'fulfilled' && result.value) cache.current.set(String(result.value.itemId), result.value);
        }
        setDetails(Object.fromEntries(cache.current));
      }
    };
    void loadDetails();
    return () => { active = false; };
  }, [items]));

  const wishes = (items ?? []).map((item) => {
    const detail = details[String(item.itemId)];
    return {
      ...item,
      categoryName: item.categoryName ?? detail?.categoryName,
      location: item.location ?? detail?.location,
      aiPhotoVerified: item.aiPhotoVerified ?? detail?.aiPhotoVerified,
    };
  });
  const categories = [...new Set(wishes.flatMap(({ categoryName }) => categoryName ? [categoryName] : []))];
  const selectedCategory = category && categories.includes(category) ? category : undefined;
  const matching = wishes.filter((item) => !selectedCategory || item.categoryName === selectedCategory);
  matching.sort((a, b) => {
    if (sort === 'priceLow' && a.price !== b.price) return a.price - b.price;
    if (sort === 'priceHigh' && a.price !== b.price) return b.price - a.price;
    return b.wishId - a.wishId;
  });
  const remaining = matching.length - limit;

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
        <Text accessibilityRole="header" style={styles.heading}>관심 물건</Text>
      </View>

      <FlatList
        data={matching.slice(0, limit)}
        numColumns={2}
        keyExtractor={(item) => String(item.itemId)}
        contentContainerStyle={styles.content}
        columnWrapperStyle={styles.columns}
        refreshing={Boolean(items) && loading}
        onRefresh={refresh}
        renderItem={({ item }) => (
          <WishlistCard item={item} disabled={loading || Boolean(error) || changingId !== undefined}
            changing={changingId === String(item.itemId)} onRemove={() => {
              void toggle(item.itemId).catch((error) => Alert.alert('관심 물건', authErrorMessage(error)));
            }} />
        )}
        ListHeaderComponent={(
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={styles.title}>다시 만나고 싶은 물건</Text>
            {error === 'network' && (
              <View style={styles.feedback}>
                <Text style={styles.muted}>관심 물건을 불러오지 못했어요.</Text>
                <Pressable accessibilityRole="button" onPress={refresh}>
                  <Text style={styles.actionText}>다시 시도</Text>
                </Pressable>
              </View>
            )}
            {wishes.length > 0 && (
              <>
                <Text style={styles.muted}>관심 물건 {wishes.length}개를 모아두었어요.</Text>
                <View style={styles.filters}>
                  {[undefined, ...categories].map((name) => {
                    const selected = selectedCategory === name;
                    return (
                      <Pressable key={name ?? 'all'} accessibilityRole="button" accessibilityState={{ selected }}
                        style={[styles.filter, selected && styles.selectedFilter]} onPress={() => {
                          setCategory(name);
                          setLimit(PAGE_SIZE);
                        }}>
                        <Text style={[styles.filterText, selected && styles.selectedFilterText]}>{name ?? '전체'}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.summary}>
                  <Text style={styles.muted}>
                    {matching.length}개 중 {sort === 'recent' ? '최근 ' : ''}{Math.min(limit, matching.length)}개
                  </Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`관심 물건 정렬, 현재 ${sortLabels[sort]}`}
                    style={styles.sort} hitSlop={8} onPress={() => setSortOpen(true)}>
                    <Text style={styles.actionText}>{sortLabels[sort]}</Text>
                    <Ionicons name="chevron-down" size={13} color={COLORS.primary} />
                  </Pressable>
                </View>
              </>
            )}
          </View>
        )}
        ListEmptyComponent={(
          <View style={styles.empty}>
            {loading && !items ? <ActivityIndicator color={COLORS.primary} accessibilityLabel="관심 물건 불러오는 중" /> :
              error === 'guest' ? <Text style={styles.muted}>로그인 후 관심 물건을 볼 수 있어요.</Text> :
              !error && <Text style={styles.muted}>아직 관심 물건이 없어요.</Text>}
          </View>
        )}
        ListFooterComponent={remaining > 0 ? (
          <Pressable accessibilityRole="button" style={styles.more} onPress={() => setLimit((current) => current + PAGE_SIZE)}>
            <Text style={styles.actionText}>관심 물건 {remaining}개 더 보기</Text>
            <Ionicons name="chevron-down" size={15} color={COLORS.primary} />
          </Pressable>
        ) : undefined}
      />

      <SearchSortSheet visible={sortOpen} onDismiss={() => setSortOpen(false)} background={COLORS.background}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.heading}>정렬 선택</Text>
          <View accessibilityRole="radiogroup">
            {(Object.keys(sortLabels) as WishlistSort[]).map((option) => (
              <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: sort === option }}
                style={[styles.sortOption, sort === option && styles.selectedFilter]} onPress={() => {
                  setSort(option);
                  setLimit(PAGE_SIZE);
                  setSortOpen(false);
                }}>
                <Text style={styles.cardTitle}>{sortLabels[option]}</Text>
                {sort === option && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
              </Pressable>
            ))}
          </View>
        </View>
      </SearchSortSheet>
    </SafeAreaView>
  );
}

function WishlistCard({ item, disabled, changing, onRemove }: {
  item: WishlistItem;
  disabled: boolean;
  changing: boolean;
  onRemove: () => void;
}) {
  const status = statuses[item.salesStatus ?? ''];
  const metadata = [item.location, item.aiPhotoVerified ? 'AI 사진 인증' : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title} 상품 상세 보기`}
        onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(item.itemId) } })}>
        <ProductImage uri={item.itemImage} style={styles.image} />
        {status ? <Text style={[styles.status, item.salesStatus !== 'ON_SALE' && styles.inactiveStatus]}>{status}</Text> : null}
        <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.price}>{item.price.toLocaleString('ko-KR')}원</Text>
        {metadata ? <Text style={styles.metadata} numberOfLines={1}>{metadata}</Text> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title} 관심 물건에서 제거`}
        disabled={disabled} accessibilityState={{ busy: changing }} style={styles.heart} hitSlop={6} onPress={onRemove}>
        {changing ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Ionicons name="heart" size={18} color={COLORS.primary} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { paddingTop: 20, paddingBottom: 24 },
  intro: { marginHorizontal: 24, gap: 8, marginBottom: 10 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  muted: { color: COLORS.muted, fontSize: 13 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  filter: { minHeight: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center', backgroundColor: COLORS.surface },
  selectedFilter: { backgroundColor: COLORS.primaryLight },
  filterText: { color: COLORS.muted, fontSize: 12 },
  selectedFilterText: { color: COLORS.primary, fontWeight: '700' },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  columns: { paddingHorizontal: 18 },
  card: { width: '50%', paddingHorizontal: 6, marginBottom: 20 },
  image: { width: '100%', aspectRatio: 1.4, borderRadius: 12, backgroundColor: COLORS.surface },
  status: { color: COLORS.primary, fontSize: 11, fontWeight: '700', marginTop: 5 },
  inactiveStatus: { color: COLORS.muted },
  cardTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800', marginTop: 4 },
  price: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 5 },
  metadata: { color: COLORS.muted, fontSize: 11, marginTop: 6 },
  heart: {
    position: 'absolute', top: 8, right: 14, width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background,
  },
  more: { minHeight: 44, flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20 },
  feedback: { gap: 8, paddingVertical: 6 },
  sheet: { padding: 24, gap: 12 },
  sortOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 52, borderRadius: 10, paddingHorizontal: 12,
  },
});
