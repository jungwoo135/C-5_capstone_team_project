import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';
import ProfileAvatar from './profile-avatar';

export default function ProfileIdentity({ nickname, subtitle, imageUri }: {
  nickname: string; subtitle?: string | null; imageUri?: string;
}) {
  return (
    <View style={styles.identity}>
      <ProfileAvatar uri={imageUri} />
      <View style={styles.identityText}>
        <Text style={styles.nickname}>{nickname}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  identityText: { flex: 1, gap: 4 },
  nickname: { color: COLORS.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 13 },
});
