import Link from 'next/link';
import {headers} from 'next/headers';
import {AdminCatalog} from '../../components/admin/AdminCatalog';
import {AdminAccessError, requireAdmin} from '../../lib/auth/admin';
import {readSessionToken} from '../../lib/auth/session';
import {getPrisma} from '../../lib/db/prisma';

export default async function AdminPage() {
  const request = new Request('http://localhost/admin', {headers: await headers()});
  const token = readSessionToken(request);
  let categories: {id: string; name: string}[] | null = null;
  let message = '';
  try {
    if (!token) throw new AdminAccessError(401);
    const db = getPrisma();
    await requireAdmin(db, token);
    categories = await db.category.findMany({orderBy: {name: 'asc'}, select: {id: true, name: true}});
  } catch (error) {
    message = error instanceof AdminAccessError ? error.message : 'Product administration temporarily unavailable.';
  }
  return <main className="account-page">
    <Link href="/account">← Back to your account</Link>
    <p className="eyebrow">NOVA OPERATIONS</p>
    <h1>Product administration</h1>
    {categories ? <><p><Link href="/admin/orders">Manage simulated orders</Link></p><AdminCatalog categories={categories}/></> : <p role="alert">{message}</p>}
  </main>;
}
