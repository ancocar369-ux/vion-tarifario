import type { Metadata } from 'next';

import { FormularioServicio } from '@/components/tarifario/formulario-servicio';
import { AppPage } from '@/components/ui';

export const metadata: Metadata = { title: 'Editar servicio' };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppPage description="Los cambios quedan en el historial con su versión anterior y nueva." title="Servicio">
      <FormularioServicio key={id} servicioId={id} />
    </AppPage>
  );
}
