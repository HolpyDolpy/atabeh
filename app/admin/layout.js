import { redirect } from 'next/navigation';
import { requireAdmin } from '../../lib/auth';
import AdminNav from '../../components/AdminNav';

// Admin pages depend on the live database and an authenticated request. Keeping
// the whole section dynamic prevents builds from querying production or baking
// private catalog data into a static page.
export const dynamic = 'force-dynamic';

export default async function AdminLayout({children}){const admin=await requireAdmin();if(!admin)redirect('/admin-access');return <div className="admin-shell"><AdminNav/><main id="main-content" className="admin-main">{children}</main></div>}
