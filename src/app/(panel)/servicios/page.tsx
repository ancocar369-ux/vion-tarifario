import type { Metadata } from 'next';

import { ListaServicios } from '@/components/tarifario/lista-servicios';

export const metadata: Metadata = { title: 'Servicios' };

export default function Pagina() {
  return <ListaServicios />;
}
