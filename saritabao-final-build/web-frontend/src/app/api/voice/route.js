import { NextResponse } from 'next/server';
import { getSnapshot } from '@/lib/db';
import { resolveGroqApiKey, runMultimodalKiranaAgent, transcribeAudioWithGroq } from '@/lib/groqKirana';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio');
    const textHint = (formData.get('textHint') || '').toString().trim();
    const imageBase64 = (formData.get('imageBase64') || '').toString();
    const clientKey = request.headers.get('x-groq-key') || (formData.get('groqKey') || '').toString();

    let transcript = '';
    let sttSource = '';

    const hasGroqKey = Boolean(resolveGroqApiKey(clientKey));

    if (audioFile && typeof audioFile.arrayBuffer === 'function' && audioFile.size > 150 && hasGroqKey) {
      try {
        const sttRes = await transcribeAudioWithGroq(
          audioFile,
          audioFile.name || 'recording.webm',
          clientKey
        );
        if (sttRes.text) {
          transcript = sttRes.text;
          sttSource = sttRes.provider;
        }
      } catch (err) {
        console.warn('Groq Whisper error, checking WebSpeech fallback:', err.message);
      }
    }

    if (!transcript && textHint) {
      transcript = textHint;
      sttSource = 'Browser Web Speech';
    }

    if (!transcript && !imageBase64) {
      return NextResponse.json({
        status: 'error',
        message: hasGroqKey
          ? '❌ Could not hear clear words from the audio. Please hold/tap the mic and speak clearly.'
          : '❌ No voice detected. Set GROQ_API_KEY (or paste it in Settings) to enable Whisper STT on all browsers, or type below.',
      });
    }

    const aiRes = await runMultimodalKiranaAgent({
      text: transcript,
      imageBase64,
      clientKey,
    });

    const snapshot = await getSnapshot();

    return NextResponse.json({
      ...aiRes,
      transcription: transcript || aiRes.transcription,
      provider: sttSource ? `${sttSource} ➔ ${aiRes.provider}` : aiRes.provider,
      snapshot,
    });
  } catch (err) {
    console.error('Voice API error:', err);
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
