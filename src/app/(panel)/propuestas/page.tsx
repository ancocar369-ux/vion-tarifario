import type { Metadata } from 'next';

import { Propuestas } from '@/components/tarifario/propuestas';

export const metadata: Metadata = { title: 'Propuestas y cierres' };

export default function Pagina() {
  return <Propuestas />;
}
