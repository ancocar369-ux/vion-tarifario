import type { ReactNode } from 'react';

import { Consola } from '@/components/tarifario/consola';

export default function LayoutPanel({ children }: { children: ReactNode }) {
  return <Consola>{children}</Consola>;
}
