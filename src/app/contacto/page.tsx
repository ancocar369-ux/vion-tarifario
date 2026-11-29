import type { Metadata } from 'next';

import { Contacto } from '@/components/tarifario/contacto';

export const metadata: Metadata = {
  title: 'Contacto',
  description: 'Pedí una cotización a Vion Casa Productora: transmisiones, circuito cerrado y rodajes.',
};

export default function Pagina() {
  return <Contacto />;
}
