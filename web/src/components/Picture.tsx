import { useState, type ReactNode } from 'react';

interface PictureProps {
  src: string | null;
  className?: string;
  /** Aparece sem imagem ou se ela não carregar. */
  children?: ReactNode;
}

/** Imagem decorativa: o nome já está escrito ao lado. */
export function Picture({ src, className, children = null }: PictureProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || src === failedSrc) return children;
  return <img className={className} src={src} alt="" onError={() => setFailedSrc(src)} />;
}
