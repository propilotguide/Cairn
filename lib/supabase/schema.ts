// Cairn's tables live in their own Postgres schema so the app can share a
// Supabase project with Bothy without touching Bothy's public tables.
export const DB_SCHEMA = 'cairn' as const;
