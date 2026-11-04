import type { Metadata } from 'next';
import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { MockPaymentContent } from '@/components/subscription/mock-payment-content';

export const metadata: Metadata = { title: 'Mock Checkout | Photobooth' };

export default function MockCheckoutPage({ params }: { params: { id: string } }) {
  return <DashboardWrapper allowSubscriptionBuyer={true}><div className="space-y-6"><div><h1 className="text-3xl font-bold">Checkout Uji</h1><p className="mt-1 text-sm text-foreground-secondary">Simulasikan hasil pembayaran tanpa transaksi uang nyata. Aktivasi memerlukan persetujuan admin.</p></div><MockPaymentContent transactionId={params.id} /></div></DashboardWrapper>;
}
