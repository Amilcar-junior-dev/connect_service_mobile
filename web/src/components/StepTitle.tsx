import { useEffect, useRef, type ReactNode } from 'react';

interface StepTitleProps {
  children: ReactNode;
  /** Ao trocar de tela, leva o leitor de tela e o teclado para o começo dela. */
  takesFocus: boolean;
  isMain?: boolean;
}

export function StepTitle({ children, takesFocus, isMain = false }: StepTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) ref.current?.focus({ preventScroll: true });
  }, [takesFocus]);
  const Tag = isMain ? 'h1' : 'h2';
  return (
    <Tag ref={ref} tabIndex={-1} className={`title`}>
      {children}
    </Tag>
  );
}
