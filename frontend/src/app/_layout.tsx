
import { Stack } from 'expo-router';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { ListingPhotosProvider } from '../components/listing-photos';
import { SignupDraftProvider } from '../components/signup-draft';

export default function RootLayout() {
  return (
    <KeyboardProvider>
      <SignupDraftProvider>
        <ListingPhotosProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="home" options={{ animation: 'none' }} />
            <Stack.Screen name="chat" options={{ animation: 'none' }} />
            <Stack.Screen name="profile" options={{ animation: 'none' }} />
          </Stack>
        </ListingPhotosProvider>
      </SignupDraftProvider>
    </KeyboardProvider>
  );
}
