import { supabase } from '~/lib/supabase';

/** Nome e foto guardados no login. Servem enquanto a empresa não carrega. */
export const accountService = {
  async fetchProfile(): Promise<{ name: string; avatarUrl: string }> {
    const { data } = await supabase.auth.getUser();
    const metadata = data?.user?.user_metadata;
    return { name: metadata?.full_name ?? '', avatarUrl: metadata?.avatar_url ?? '' };
  },
};
