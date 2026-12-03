import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../constants/theme';

const palette = {
  background: '#FAF7F2',
  surface: '#F0EAE1',
  border: '#E6DFD8',
  accent: '#71445F',
  naver: '#03C75A',
};

export default function LoginScreen() {
  const { height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const availableHeight = height - top - bottom;
  const comfortable = availableHeight >= 680 && fontScale <= 1.15;
  const heroHeight = Math.max(56, Math.min(132, availableHeight - (comfortable ? 570 : 540)));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[styles.content, comfortable && styles.roomierContent]}
        showsVerticalScrollIndicator={false}>
        <Text style={styles.brand}>신중</Text>
        <Text accessibilityRole="header" style={[styles.title, comfortable && styles.roomierTitle]}>
          {'가까운 이웃과,\n새 쓰임을 시작해요.'}
        </Text>
        <Text style={styles.intro}>
          {'내게는 안 쓰는 물건이 이웃에게는 반가운 발견.\n신중에서 오래 쓰는 즐거움을 나눠요.'}
        </Text>
        <Image source={require('../../assets/login-hero.jpg')}
          style={[styles.hero, comfortable && styles.roomierSection, { height: heroHeight }]}
          accessibilityLabel="책과 머그잔이 놓인 나무 의자" />

        <Text style={[styles.loginPrompt, comfortable && styles.roomierSection]}>편한 방법으로 로그인하세요</Text>
        <View style={[styles.loginButtons, comfortable && styles.roomierButtons]}>
          <Pressable disabled accessibilityRole="button" style={[styles.loginButton, styles.apple]}>
            <View style={styles.buttonIcon}><Ionicons name="logo-apple" size={26} color={COLORS.white} /></View>
            <Text style={[styles.buttonLabel, styles.appleLabel]}>Apple로 로그인</Text>
          </Pressable>
          <Pressable disabled accessibilityRole="button" style={[styles.loginButton, styles.outline]}>
            <View style={styles.buttonIcon}>
              <Image source={require('../../assets/login-google.png')} style={styles.googleIcon} />
            </View>
            <Text style={styles.buttonLabel}>Google로 로그인</Text>
          </Pressable>
          <Pressable disabled accessibilityRole="button" style={[styles.loginButton, styles.naver]}>
            <View style={styles.buttonIcon}><Text style={styles.naverIcon}>N</Text></View>
            <Text style={styles.buttonLabel}>네이버로 로그인</Text>
          </Pressable>
          <Link href="/email-login" asChild>
            <Pressable accessibilityRole="button" style={StyleSheet.flatten([styles.loginButton, styles.email])}>
              <View style={styles.buttonIcon}><Ionicons name="mail-outline" size={24} color={palette.accent} /></View>
              <Text style={[styles.buttonLabel, styles.accentLabel]}>이메일로 로그인</Text>
            </Pressable>
          </Link>
        </View>

        <Text style={[styles.signupPrompt, comfortable && styles.roomierSignup]}>아직 회원이 아니신가요?</Text>
        <View style={[styles.joinRow, styles.outline]}>
          <Link href="/signup" asChild>
            <Pressable accessibilityRole="button" style={styles.joinButton}>
              <Text style={[styles.buttonLabel, styles.accentLabel]}>회원가입 하기</Text>
            </Pressable>
          </Link>
          <View style={styles.divider} />
          <Link href="/home" replace asChild>
            <Pressable accessibilityRole="button" style={styles.joinButton}>
              <Text style={[styles.buttonLabel, styles.accentLabel]}>게스트(둘러보기)</Text>
            </Pressable>
          </Link>
        </View>
        <View style={[styles.footer, comfortable && styles.roomierSection]}>
          <Text style={styles.footerText}>로그인 시 신중의 아래 약관에 동의하게 됩니다.</Text>
          <Text style={styles.footerText}>
            <Text style={styles.underlined}>이용약관</Text>
            {'  ·  '}
            <Text style={styles.underlined}>개인정보 처리방침</Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 10 },
  brand: { color: palette.accent, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  title: { color: COLORS.text, fontSize: 28, lineHeight: 34, fontWeight: '800', marginTop: 8 },
  intro: { color: COLORS.muted, fontSize: 14, lineHeight: 19, marginTop: 6 },
  hero: { width: '100%', borderRadius: 16, marginTop: 10 },
  loginPrompt: { color: COLORS.muted, fontSize: 13, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  loginButtons: { gap: 6 },
  loginButton: { minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonIcon: { position: 'absolute', left: 18, alignItems: 'center', justifyContent: 'center', width: 28 },
  buttonLabel: { color: COLORS.text, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  apple: { backgroundColor: '#000000' },
  appleLabel: { color: COLORS.white },
  outline: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: palette.border },
  googleIcon: { width: 24, height: 24 },
  naver: { backgroundColor: palette.naver },
  naverIcon: { color: COLORS.white, fontSize: 30, lineHeight: 34, fontWeight: '900' },
  email: { backgroundColor: palette.surface },
  accentLabel: { color: palette.accent },
  signupPrompt: { color: COLORS.muted, fontSize: 13, marginTop: 4, marginBottom: 4 },
  joinRow: { minHeight: 46, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  joinButton: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  divider: { width: 1, height: 24, backgroundColor: palette.border },
  footer: { marginTop: 10, gap: 2, alignItems: 'center' },
  footerText: { color: COLORS.muted, fontSize: 11, textAlign: 'center' },
  underlined: { textDecorationLine: 'underline' },
  roomierContent: { paddingTop: 16 },
  roomierTitle: { marginTop: 12 },
  roomierSection: { marginTop: 14 },
  roomierButtons: { gap: 8 },
  roomierSignup: { marginTop: 8 },
});
