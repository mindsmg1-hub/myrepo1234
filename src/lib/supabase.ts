import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('MY_')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export async function uploadEvidenceToSupabaseStorage(
  file: File,
  bucket = 'eco-evidence'
): Promise<{ ok: boolean; path?: string; publicUrl?: string; error?: string }> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase Storage not yet configured in environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).',
    };
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `uploads/${Date.now()}_${safeName}`;
  const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return { ok: true, path: objectPath, publicUrl: data.publicUrl };
}
