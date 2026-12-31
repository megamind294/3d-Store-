import Link from 'next/link';
import {headers} from 'next/headers';
import {AdminOrders} from '../../../components/admin/AdminOrders';
import {AdminAccessError, requireAdmin} from '../../../lib/auth/admin';
import {readSessionToken} from '../../../lib/auth/session';
import {getPrisma} from '../../../lib/db/prisma';

export default async function AdminOrdersPage() {
  const token = readSessionToken(new Request('http://localhost/admin/orders', {headers: await headers()}));
  let error: string | undefined;
  try {
    if (!token) throw new AdminAccessError(401);
    await requireAdmin(getPrisma(), token);
  } catch (cause) {
    error = cause instanceof AdminAccessError ? cause.message : 'Order administration temporarily unavailable.';
  }
  return <main className="account-page">
    <Link href="/admin">← Product administration</Link>
    <p className="eyebrow">NOVA OPERATIONS</p>
    <h1>Simulated orders</h1>
    <p>These are demo orders. No payment or refund is processed.</p>
    {error ? <p role="alert">{error}</p> : <AdminOrders/>}
  </main>;
}
