import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Credentials, SignupRegion } from '../services/auth-service';

const SignupDraft = createContext<{
  credentials: Credentials | null;
  setCredentials: (credentials: Credentials | null) => void;
  neighborhood: SignupRegion | null;
  setNeighborhood: (neighborhood: SignupRegion | null) => void;
} | null>(null);

export function SignupDraftProvider({ children }: { children: ReactNode }) {
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [neighborhood, setNeighborhood] = useState<SignupRegion | null>(null);
  return <SignupDraft.Provider value={{ credentials, setCredentials, neighborhood, setNeighborhood }}>{children}</SignupDraft.Provider>;
}

export function useSignupDraft() {
  const draft = useContext(SignupDraft);
  if (!draft) throw new Error('SignupDraftProvider is required');
  return draft;
}
