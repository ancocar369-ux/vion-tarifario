import type { Metadata } from 'next';

import { Panel } from '@/components/tarifario/panel';

export const metadata: Metadata = { title: 'Panel' };

export default function Pagina() {
  return <Panel />;
}
