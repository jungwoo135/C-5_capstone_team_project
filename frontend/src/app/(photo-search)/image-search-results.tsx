import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePhotoSearchResult, type PhotoSearchDisplayResult } from '../../components/photo-search-result-context';
import ScreenHeader from '../../components/screen-header';
import SearchResultRow from '../../components/search-result-row';
import { COLORS } from '../../constants/theme';
import { getAvailableItems, type Item } from '../../services/item-service';
import { getPhotoSearchDemoItems, matchesPhotoCategory, PHOTO_SEARCH_DEMO_MODE, rankPhotoItems } from '../../services/photo-search-service';

export default function ImageSearchResultsScreen() {
  const { result } = usePhotoSearchResult();

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: '사진 검색 결과' }} />
      <StatusBar style="dark" />
      <ScreenHeader title="사진 검색 결과" fallbackHref="/image-search" trailing={result?.photoUri ? (
        <Image source={{ uri: result.photoUri }} style={styles.searchPhoto} resizeMode="cover"
          accessibilityLabel="검색에 사용한 사진" />
      ) : undefined} />
      {result ? (PHOTO_SEARCH_DEMO_MODE ? <BicycleDemoResults /> : <PhotoSearchResults result={result} />) : (
        <View style={styles.content}>
          <Text style={styles.feedback}>사진을 선택해 검색해 주세요.</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function BicycleDemoResults() {
  const [items, setItems] = useState<Item[] | 'error'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void getAvailableItems().then(
      (catalog) => { if (active) setItems(getPhotoSearchDemoItems(catalog)); },
      () => { if (active) setItems('error'); },
    );
    return () => { active = false; };
  }, [attempt]);

  return (
    <FlatList data={Array.isArray(items) ? items : []} keyExtractor={(item) => String(item.itemId)}
      renderItem={({ item }) => <SearchResultRow item={item} />} contentContainerStyle={styles.content}
      ListHeaderComponent={Array.isArray(items) ? (
        <Text style={[styles.count, styles.header]} accessibilityLiveRegion="polite">검색 결과 {items.length}개</Text>
      ) : undefined}
      ListEmptyComponent={items === undefined ? (
        <ActivityIndicator color={COLORS.primary} accessibilityLabel="검색 결과 불러오는 중" />
      ) : items === 'error' ? (
        <View style={styles.empty}>
          <Text style={styles.feedback}>상품 목록을 불러오지 못했어요.</Text>
          <Pressable accessibilityRole="button" style={styles.retry} onPress={() => {
            setItems(undefined);
            setAttempt((current) => current + 1);
          }}>
            <Text style={styles.selectedLabel}>다시 시도</Text>
          </Pressable>
        </View>
      ) : <Text style={styles.feedback}>판매 중인 자전거가 없어요.</Text>}
    />
  );
}

function PhotoSearchResults({ result }: { result: PhotoSearchDisplayResult }) {
  const [categoryId, setCategoryId] = useState<number>();
  const [categoryItems, setCategoryItems] = useState<{ categoryId: number; items: Item[] | 'error' }>();
  const [related, setRelated] = useState<{ items: Item[]; failed: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const category = result.candidates.find((candidate) => candidate.categoryId === categoryId);

  useEffect(() => {
    const recommended = result.recommended;
    if (!recommended) return;
    let active = true;
    const missing = result.candidates.filter((candidate) => candidate.categoryId !== recommended.categoryId &&
      !result.items.some((item) => matchesPhotoCategory(item, candidate) && (!item.salesStatus || item.salesStatus === 'ON_SALE')));
    void Promise.allSettled([
      getAvailableItems(),
      ...missing.map(async (candidate) => {
        const items = await getAvailableItems(candidate.categoryId);
        return items.filter((item) => matchesPhotoCategory(item, candidate));
      }),
    ]).then((responses) => {
      if (active) {
        setRelated({
          items: responses.flatMap((response) => response.status === 'fulfilled' ? response.value : []),
          failed: responses.some((response) => response.status === 'rejected'),
        });
      }
    });
    return () => { active = false; };
  }, [catalogAttempt, result]);

  useEffect(() => {
    if (!category) return;
    const selectedId = category.categoryId;
    let active = true;
    void getAvailableItems(selectedId).then(
      (data) => {
        if (active) setCategoryItems({ categoryId: selectedId, items: data.filter((item) => matchesPhotoCategory(item, category)) });
      },
      () => { if (active) setCategoryItems({ categoryId: selectedId, items: 'error' }); },
    );
    return () => { active = false; };
  }, [attempt, category]);

  const isRankedList = categoryId === undefined && Boolean(result.recommended);
  const items = categoryId !== undefined && categoryItems?.categoryId === categoryId ? categoryItems.items : undefined;
  const matches = isRankedList
    ? rankPhotoItems([...result.items, ...(related?.items ?? [])], result.candidates)
    : Array.isArray(items) ? rankPhotoItems(items, []) : [];
  const loading = isRankedList ? related === undefined : categoryId !== undefined && items === undefined;

  const selectCategory = (id?: number) => {
    if (categoryId === id) return;
    setCategoryItems(undefined);
    setCategoryId(id);
  };

  const retry = () => {
    if (isRankedList) {
      setRelated((previous) => previous?.items.length ? { ...previous, failed: false } : undefined);
      setCatalogAttempt((current) => current + 1);
    } else {
      setCategoryItems(undefined);
      setAttempt((current) => current + 1);
    }
  };

  return (
    <FlatList data={matches} keyExtractor={(item) => String(item.itemId)}
      renderItem={({ item }) => <SearchResultRow item={item} />} contentContainerStyle={styles.content}
      ListHeaderComponent={(
        <View style={styles.header}>
          {!result.recommended && (
            <Text style={styles.feedback}>AI가 사진을 분류하지 못했어요. 카테고리를 선택해 주세요.</Text>
          )}
          <View style={styles.categories}>
            {result.recommended && (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: isRankedList }}
                style={[styles.category, isRankedList && styles.selectedCategory]} onPress={() => selectCategory()}>
                <Text style={[styles.categoryLabel, isRankedList && styles.selectedLabel]}>전체</Text>
              </Pressable>
            )}
            {result.candidates.map((category) => {
              const selected = categoryId === category.categoryId;
              return (
                <Pressable key={category.categoryId} accessibilityRole="button" accessibilityState={{ selected }}
                  style={[styles.category, selected && styles.selectedCategory]} onPress={() => selectCategory(category.categoryId)}>
                  <Text style={[styles.categoryLabel, selected && styles.selectedLabel]}>{category.categoryName}</Text>
                </Pressable>
              );
            })}
          </View>
          {(isRankedList || Array.isArray(items)) && (!loading || matches.length > 0) && (
            <Text style={styles.count} accessibilityLiveRegion="polite">
              검색 결과 {matches.length}개 · {isRankedList ? '카테고리 관련성순' : '최신순'}
            </Text>
          )}
          {isRankedList && related?.failed && matches.length > 0 && (
            <View style={styles.empty}>
              <Text style={styles.feedback}>일부 상품을 불러오지 못했어요.</Text>
              <Pressable accessibilityRole="button" style={styles.retry} onPress={retry}>
                <Text style={styles.selectedLabel}>다시 시도</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
      ListEmptyComponent={
        loading ? <ActivityIndicator color={COLORS.primary} accessibilityLabel="검색 결과 불러오는 중" /> :
        !isRankedList && categoryId === undefined ? undefined :
        items === 'error' || (isRankedList && related?.failed) ? (
          <View style={styles.empty}>
            <Text style={styles.feedback}>상품 목록을 불러오지 못했어요.</Text>
            <Pressable accessibilityRole="button" style={styles.retry} onPress={retry}>
              <Text style={styles.selectedLabel}>다시 시도</Text>
            </Pressable>
          </View>
        ) : <Text style={styles.feedback}>
          {isRankedList ? '사진과 관련된 판매 중 물건이 없어요.' : '이 카테고리에 판매 중인 물건이 없어요.'}
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  searchPhoto: { width: 40, height: 40, borderRadius: 8, backgroundColor: COLORS.surface },
  content: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 24 },
  header: { gap: 14, marginBottom: 8 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: {
    minHeight: 36, justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 6,
    borderRadius: 18, backgroundColor: COLORS.surface,
  },
  selectedCategory: { backgroundColor: COLORS.primaryLight },
  categoryLabel: { color: COLORS.muted, fontSize: 13 },
  selectedLabel: { color: COLORS.primary, fontWeight: '800' },
  count: { color: COLORS.muted, fontSize: 12 },
  feedback: { color: COLORS.muted, fontSize: 14, lineHeight: 21 },
  empty: { gap: 8 },
  retry: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
});
