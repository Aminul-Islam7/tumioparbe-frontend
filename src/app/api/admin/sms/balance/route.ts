import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/rbac';

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const token = (process.env.GREENWEB_API_TOKEN || '').trim();
  if (!token) {
    return NextResponse.json({ configured: false, balance: null, error: 'GREENWEB_API_TOKEN not configured.' });
  }

  try {
    const url = `http://api.greenweb.com.bd/g_api.php?token=${encodeURIComponent(token)}&balance`;
    const res = await fetch(url, { cache: 'no-store' });
    const raw = (await res.text()).trim();
    return NextResponse.json({ configured: true, balance: raw });
  } catch {
    return NextResponse.json({ configured: true, balance: null, error: 'Could not reach GreenWeb API.' }, { status: 502 });
  }
}
