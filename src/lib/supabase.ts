/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types.js';

// No fallbacks on purpose: a hardcoded project URL and anon key here meant the
// app silently talked to one specific Supabase project. Set both variables in
// .env (see .env.example); the app fails loudly when they are missing.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'MISSING SUPABASE CREDENTIALS: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file (copy .env.example) and restart the dev server.'
  );
}

// Initialize the Supabase client with strongly typed schema and persistence
// "Remember me" has to mean something. On, the session goes to localStorage and
// survives a browser restart; off, it goes to sessionStorage and ends with the
// tab. The auth page writes the choice before it signs anyone in.
const REMEMBER_KEY = 'sussbury_remember';
const authStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    try {
      const remember = window.localStorage.getItem(REMEMBER_KEY) !== '0';
      if (remember) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      }
    } catch {
      /* storage blocked: the session lasts this page only */
    }
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      /* nothing stored */
    }
  },
};

const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: authStorage,
  }
});

export default supabase;

// Re-export specific interfaces for application usage
export type { 
  Profile, 
  ScanHistory, 
  FamilyAlert, 
  BlockedSender,
  Database,
  SupportedLanguage,
  UserRole,
  ContentType,
  Verdict,
  ThreatType,
  RiskLevel,
  AlertType,
  ActionTaken,
  SenderType
} from './database.types.js';
