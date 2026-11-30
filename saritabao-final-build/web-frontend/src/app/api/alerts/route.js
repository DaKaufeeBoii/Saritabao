import { NextResponse } from 'next/server';
import { generateAlerts } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await generateAlerts();
    return NextResponse.json({ status: 'ok', ...data });
  } catch (err) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
