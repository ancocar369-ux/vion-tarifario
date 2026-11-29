import type { Metadata } from 'next';

import { Entrada } from '@/components/tarifario/entrada';

export const metadata: Metadata = { title: 'Entrada' };

export default function Home() {
  return <Entrada />;
}
