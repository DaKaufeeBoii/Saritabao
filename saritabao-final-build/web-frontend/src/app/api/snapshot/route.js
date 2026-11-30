import { NextResponse } from 'next/server';
import { getSnapshot, resetDemoDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const snapshot = await getSnapshot();
    return NextResponse.json({
      status: 'ok',
      groq_configured: Boolean(process.env.GROQ_API_KEY),
      ...snapshot,
    });
  } catch (err) {
    console.error('Snapshot error:', err);
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (body.action === 'reset') {
      const snapshot = await resetDemoDb();
      return NextResponse.json({
        status: 'ok',
        message: '🔄 Demo Kirana data reset successfully!',
        groq_configured: Boolean(process.env.GROQ_API_KEY),
        ...snapshot,
      });
    }
    return NextResponse.json({ status: 'error', message: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
