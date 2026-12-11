import type { ReactElement, ReactNode } from 'react';
import { Tooltip } from 'radix-ui';

interface TipProps {
  label: ReactNode;
  side?: 'bottom' | 'right';
  children: ReactElement;
}

export function Tip({ label, side = 'bottom', children }: TipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="radix-tooltip" side={side} sideOffset={side === 'right' ? 8 : 6}>
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
