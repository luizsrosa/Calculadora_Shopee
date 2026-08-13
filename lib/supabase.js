import { createClient } from '@supabase/supabase-js';

// Essas duas variáveis são PÚBLICAS de propósito (rodam no navegador do usuário).
// A chave "publishable/anon" é segura para expor: ela só faz o que as
// políticas de RLS do banco permitirem (ver sql/schema.sql).
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);
