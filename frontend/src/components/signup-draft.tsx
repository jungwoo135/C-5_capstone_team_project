import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Credentials } from '../services/auth-service';

const SignupDraft = createContext<{
  credentials: Credentials | null;
  setCredentials: (credentials: Credentials | null) => void;
} | null>(null);

export function SignupDraftProvider({ children }: { children: ReactNode }) {
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  return <SignupDraft.Provider value={{ credentials, setCredentials }}>{children}</SignupDraft.Provider>;
}

export function useSignupDraft() {
  const draft = useContext(SignupDraft);
  if (!draft) throw new Error('SignupDraftProvider is required');
  return draft;
}
