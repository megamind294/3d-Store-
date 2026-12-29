import type {Metadata} from 'next';
import Link from 'next/link';
import {AccountPanel} from '../../components/account/AccountPanel';

export const metadata: Metadata = {title: 'Your account — NOVA'};

export default function AccountPage() {
  return (
    <main className="account-page">
      <Link href="/">← Back to the showroom</Link>
      <p className="eyebrow">NOVA CUSTOMER ACCOUNT</p>
      <h1>Your account</h1>
      <p>Manage your sign-in and view your simulated orders. No payment is taken.</p>
      <AccountPanel/>
      <p><Link href="/admin">Administrator workspace</Link></p>
    </main>
  );
}
