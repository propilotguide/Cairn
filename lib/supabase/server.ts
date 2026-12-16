import { createServerClient, type CookieOptions } from '@supabase/ssr';

type CookieToSet = { name: string; value: string; options: CookieOptions };
import { cookies } from 'next/headers';
import type { Database } from '@/types/database';
import { localDate } from '@/lib/dates';
import { DB_SCHEMA } from '@/lib/supabase/schema';

// Use in Server Components, Server Actions and Route Handlers.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: DB_SCHEMA },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component, which can't set cookies.
            // middleware.ts refreshes the session, so this is safe to ignore.
          }
        },
      },
    },
  );
}

// Signed-in user plus their local date. Throws if not signed in.
export async function getSessionContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const { data: profile } = await supabase
    .from('profiles')
    .select('timezone, display_name, stack_variant')
    .eq('id', user.id)
    .single();

  const timezone: string = profile?.timezone ?? 'UTC';

  return {
    supabase,
    user,
    timezone,
    displayName: (profile?.display_name as string | null) ?? null,
    today: localDate(timezone),
    variant: (profile?.stack_variant === 'travel' ? 'travel' : 'home') as 'home' | 'travel',
  };
}
