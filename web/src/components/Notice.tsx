import { useEffect, useRef } from 'react';

import type { CompanyLinks } from '~/utils/links';

import { Contact } from './Contact';

interface NoticeProps {
  /** Um objeto novo a cada aviso, mesmo com texto igual: assim ele volta a aparecer. */
  notice: { text: string; withContact?: boolean } | null;
  links?: CompanyLinks | null;
}

/** A área existe sempre, para o leitor de tela anunciar quando o texto aparece. */
export function Notice({ notice, links = null }: NoticeProps) {
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Quem confirma está no fim da página: sem rolar, o aviso ficaria fora da tela
    if (notice) area.current?.scrollIntoView({ block: 'nearest' });
  }, [notice]);
  return (
    <div role="alert" ref={area} className={`notice-area`}>
      {notice && (
        <div className={`notice`}>
          <p>{notice.text}</p>
          {notice.withContact && <Contact links={links} />}
        </div>
      )}
    </div>
  );
}
