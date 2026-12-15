import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';
import ProductImage from './product-image';

interface TradeHistoryCardProps {
  item: { itemId: number | string; title: string; price: number; itemImage?: string | null };
  status?: string;
  metadata: string;
  actions: { label: string; onPress?: () => void; primary?: boolean }[];
}

export default function TradeHistoryCard({ item, status, metadata, actions }: TradeHistoryCardProps) {
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title} 상품 상세 보기`}
        style={styles.summary}
        onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(item.itemId) } })}>
        <ProductImage uri={item.itemImage} style={styles.thumbnail} />
        <View style={styles.copy}>
          {status ? <Text style={styles.status}>{status}</Text> : null}
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.price}>{item.price.toLocaleString('ko-KR')}원</Text>
          {metadata ? <Text style={styles.metadata} numberOfLines={1}>{metadata}</Text> : null}
        </View>
      </Pressable>
      <View style={styles.actions}>
        {actions.map(({ label, onPress, primary }) => (
          <Pressable key={label} accessibilityRole="button" disabled={!onPress} onPress={onPress}
            style={[styles.action, primary && styles.primaryAction]}>
            <Text style={[styles.actionLabel, primary && styles.primaryLabel]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 11, marginBottom: 12, gap: 10, borderRadius: 16,
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
  },
  summary: { flexDirection: 'row', gap: 12 },
  thumbnail: { width: 76, height: 76, borderRadius: 12, backgroundColor: COLORS.surface },
  copy: { flex: 1, gap: 4 },
  status: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  title: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  price: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  metadata: { color: COLORS.muted, fontSize: 11 },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    flex: 1, minHeight: 34, borderRadius: 18, backgroundColor: COLORS.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryAction: { backgroundColor: COLORS.primary },
  actionLabel: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  primaryLabel: { color: COLORS.white },
});
