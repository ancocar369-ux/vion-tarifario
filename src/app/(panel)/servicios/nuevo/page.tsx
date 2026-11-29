import type { Metadata } from 'next';

import { FormularioServicio } from '@/components/tarifario/formulario-servicio';
import { AppPage } from '@/components/ui';

export const metadata: Metadata = { title: 'Nuevo servicio' };

export default function Pagina() {
  return (
    <AppPage description="Todo servicio nuevo arranca en Borrador salvo que elijas otro estado." title="Nuevo servicio">
      <FormularioServicio />
    </AppPage>
  );
}
