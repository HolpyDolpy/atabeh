import { redirect } from 'next/navigation';
import { requireAdmin } from '../../../lib/auth';
import CatalogZipImporter from '../../../components/CatalogZipImporter';

export const dynamic='force-dynamic';

export default async function CatalogImportPage(){
  if(!await requireAdmin())redirect('/admin-access');
  return <main className="container" style={{paddingBlock:28}}>
    <CatalogZipImporter/>
  </main>;
}
