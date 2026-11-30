import { NextResponse } from 'next/server';
import { getSnapshot } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const custId = Number(searchParams.get('customer_id'));
    const snap = await getSnapshot();
    const cust = snap.customers.find((c) => c.id === custId);

    if (!cust) {
      return NextResponse.json({ status: 'error', message: 'Customer not found' }, { status: 404 });
    }

    const upiLink = `upi://pay?pa=kirana@upi&pn=KiranaStore&am=${Math.round(cust.total_balance)}&cu=INR`;
    const text = `Namaste ${cust.name} ji, aapka Kirana Store pe ₹${Math.round(cust.total_balance)} ka baki hisaab baaki hai. Kripya suvidhanusar UPI ya cash dwara bhugtan karein. UPI Link: ${upiLink} - Dhanyawaad!`;
    const whatsapp_url = `https://wa.me/${cust.phone || '919876543210'}?text=${encodeURIComponent(text)}`;

    return NextResponse.json({ status: 'ok', whatsapp_url, message: text });
  } catch (err) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
