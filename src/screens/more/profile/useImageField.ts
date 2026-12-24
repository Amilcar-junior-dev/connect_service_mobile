import { useState } from 'react';

import { companyService } from '~/services/companyService';
import { remoteImage } from '~/utils/remoteImage';

interface Draft {
  uri: string;
  /** Preenchido enquanto a imagem ainda não foi enviada. */
  base64?: string;
  isLocal: boolean;
}

interface ImageFieldOptions {
  kind: 'logo' | 'cover' | 'avatar';
  savedUrl: string | null;
}

/** Imagem em edição. Sem mudança, acompanha a que está gravada. */
export function useImageField({ kind, savedUrl }: ImageFieldOptions) {
  const [draft, setDraft] = useState<Draft | null>(null);

  return {
    uri: draft ? draft.uri : remoteImage(savedUrl),
    isDirty: draft !== null,
    change: (uri: string, base64?: string) => setDraft({ uri, base64, isLocal: true }),
    // Sem imagem salva, remover só desfaz a escolha
    remove: () => setDraft(savedUrl ? { uri: '', isLocal: false } : null),
    reset: () => setDraft(null),
    /** Devolve o valor a gravar, enviando a imagem se ela for nova. Indefinido quando nada mudou. */
    resolve: async (): Promise<string | null | undefined> => {
      if (!draft) return undefined;
      if (!draft.isLocal) return draft.uri || null;
      if (!draft.base64) throw new Error('Imagem sem conteúdo');
      const url = await companyService.uploadImage({ kind, base64: draft.base64 });
      // Se a gravação falhar depois daqui, a nova tentativa não reenvia a imagem
      setDraft({ uri: url, isLocal: false });
      return url;
    },
  };
}
