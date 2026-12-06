import { useMemo, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSignupDraft } from '../components/signup-draft';
import { COLORS } from '../constants/theme';
import { searchLegalDongs } from '../services/legal-dong-search';

export default function NeighborhoodSelectScreen() {
  const { neighborhood, setNeighborhood } = useSignupDraft();
  const { from, selectedCode } = useLocalSearchParams<{ from?: string; selectedCode?: string }>();
  const isProfileEdit = from === 'profile-edit';
  const previousCode = isProfileEdit ? selectedCode : neighborhood?.regionCode;
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchLegalDongs(query), [query]);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace(isProfileEdit ? '/profile-edit' : '/signup');
        }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>동네 선택</Text>
      </View>

      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>어느 동네에 사세요?</Text>
        <View style={styles.search}>
          <Ionicons name="search-outline" size={21} color={COLORS.muted} />
          <TextInput style={styles.input} value={query} onChangeText={setQuery}
            accessibilityLabel="동네 이름 검색" placeholder="예: 금광동, 성남시 금광동"
            placeholderTextColor={COLORS.muted} autoCorrect={false} returnKeyType="search" maxLength={80} />
          {query.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="검색어 지우기" hitSlop={8} onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={21} color={COLORS.muted} />
            </Pressable>
          )}
        </View>

        <FlatList data={results} keyExtractor={(region) => region.regionCode} style={styles.results}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          renderItem={({ item }) => {
            const selected = previousCode === item.regionCode;
            return (
              <Pressable accessibilityRole="button" accessibilityState={{ selected }}
                style={[styles.row, selected && styles.selected]} onPress={() => {
                  Keyboard.dismiss();
                  if (isProfileEdit) {
                    router.dismissTo({ pathname: '/profile-edit', params: { regionCode: item.regionCode } });
                  } else {
                    setNeighborhood(item);
                    router.dismissTo('/signup');
                  }
                }}>
                <Ionicons name="location-outline" size={19} color={COLORS.primary} />
                <Text style={styles.regionName}>{item.regionName}</Text>
                <Ionicons name={selected ? 'checkmark-circle-outline' : 'chevron-forward'} size={17} color={COLORS.primary} />
              </Pressable>
            );
          }}
          ListEmptyComponent={(
            <Text style={styles.hint} accessibilityLiveRegion="polite">
              {query.trim() ? '일치하는 법정동을 찾을 수 없어요. 지역 이름을 다시 확인해 주세요.' : '동네 이름을 입력해 검색해 주세요.'}
            </Text>
          )} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 20 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800', marginBottom: 16 },
  search: {
    minHeight: 52, borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface,
    paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  input: { flex: 1, minHeight: 50, minWidth: 0, color: COLORS.text, fontSize: 15 },
  results: { flex: 1, marginTop: 10 },
  row: {
    minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8,
    gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  selected: { borderRadius: 10, backgroundColor: COLORS.primaryLight },
  regionName: { flex: 1, color: COLORS.text, fontSize: 14 },
  hint: { color: COLORS.muted, fontSize: 13, marginTop: 10 },
});
