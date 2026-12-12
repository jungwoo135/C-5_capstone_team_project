import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';
import type { Item } from '../services/item-service';
import ProductImage from './product-image';

export default function SearchResultRow({ item }: { item: Item }) {
  const metadata = [item.location, item.createdAt?.split('T')[0], item.salesStatus === 'SOLD' ? '판매완료' : null]
    .filter(Boolean).join(' | ');
  return (
    <Pressable style={styles.result} accessibilityRole="button" accessibilityLabel={`${item.title} 상품 상세 보기`}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(item.itemId) } })}>
      <ProductImage uri={item.itemImage} style={styles.thumbnail} />
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        {metadata ? <Text style={styles.meta} numberOfLines={1}>{metadata}</Text> : null}
        <Text style={styles.price}>{item.price.toLocaleString('ko-KR')}원</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  result: {
    flexDirection: 'row', alignItems: 'center', minHeight: 94, gap: 14, paddingVertical: 5,
    borderBottomWidth: 1, borderBottomColor: '#E6DFD8',
  },
  thumbnail: { width: 100, height: 84, borderRadius: 10, backgroundColor: '#F0EAE1' },
  copy: { flex: 1, gap: 4 },
  title: { flexShrink: 1, color: COLORS.text, fontSize: 14 },
  meta: { color: COLORS.muted, fontSize: 12 },
  price: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
});
