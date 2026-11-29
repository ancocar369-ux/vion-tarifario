import type { Metadata } from 'next';

import { Control } from '@/components/tarifario/control';

export const metadata: Metadata = { title: 'Control y exportación' };

export default function Pagina() {
  return <Control />;
}
