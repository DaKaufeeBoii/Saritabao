import { NextResponse } from 'next/server';
import { getSnapshot } from '@/lib/db';
import { runMultimodalKiranaAgent } from '@/lib/groqKirana';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const text = (body.text || '').trim();
    const imageBase64 = body.imageBase64 || '';
    const clientKey = request.headers.get('x-groq-key') || body.groqKey || '';

    if (!text && !imageBase64) {
      return NextResponse.json(
        { status: 'error', message: 'Please speak, type a command, or attach an image.' },
        { status: 400 }
      );
    }

    const result = await runMultimodalKiranaAgent({ text, imageBase64, clientKey });
    const snapshot = await getSnapshot();

    return NextResponse.json({
      ...result,
      snapshot,
    });
  } catch (err) {
    console.error('Command API error:', err);
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
