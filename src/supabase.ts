import { createClient, SupabaseClient } from '@supabase/supabase-js';

let supabaseClient: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabaseClient) {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error(
        'Supabase configuration is missing. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment variables via the Settings menu.'
      );
    }

    supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
  }
  return supabaseClient;
}

export type OperationType = 'create' | 'read' | 'update' | 'delete' | 'list';

export function handleSupabaseError(error: any, operation: OperationType, path: string) {
  console.error(`Supabase Error [${operation}] on [${path}]:`, error);
  throw new Error(JSON.stringify({
    error: error.message || String(error),
    operation,
    path
  }));
}
