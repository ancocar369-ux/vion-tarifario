import type { Metadata } from 'next';

import { Historial } from '@/components/tarifario/historial';

export const metadata: Metadata = { title: 'Historial' };

export default function Pagina() {
  return <Historial />;
}
