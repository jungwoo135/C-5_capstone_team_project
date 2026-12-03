import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getCurrentUser, type AuthUser } from '../services/auth-service';

export function useRegistrationAccess(enabled = true) {
  const [user, setUser] = useState<AuthUser | null>();
  const signedIn = Boolean(user);

  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    let active = true;
    void (async () => {
      try {
        const session = await getCurrentUser();
        if (active) setUser(session?.user ?? null);
      } catch {
        if (active) setUser(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [enabled]));

  const openRegistration = () => {
    if (signedIn) {
      router.push('/register');
    } else {
      Alert.alert('로그인 후 이용 가능합니다');
    }
  };

  return { user, signedIn, openRegistration };
}
