import { NextResponse } from 'next/server';

import { getEntitlementsForUser } from '@/lib/saas/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const supabase = createClient();

  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase não configurado.' },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const entitlements = await getEntitlementsForUser(supabase, user);

  return NextResponse.json(
    { entitlements },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
