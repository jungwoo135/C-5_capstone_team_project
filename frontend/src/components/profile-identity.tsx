import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';

export default function ProfileIdentity({ nickname, subtitle }: { nickname: string; subtitle?: string | null }) {
  return (
    <View style={styles.identity}>
      <View style={styles.avatar}><Text style={styles.avatarText}>신중</Text></View>
      <View style={styles.identityText}>
        <Text style={styles.nickname}>{nickname}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: COLORS.primary, fontSize: 28, fontWeight: '800' },
  identityText: { flex: 1, gap: 4 },
  nickname: { color: COLORS.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 13 },
});
