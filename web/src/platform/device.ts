export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function downloadFile(file: { name: string; type: string; content: string }): void {
  const url = URL.createObjectURL(new Blob([file.content], { type: file.type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const setPageTitle = (title: string): void => {
  document.title = title;
};

/** Pede aos buscadores para não listar a página aberta. Devolve como desfazer. */
export function hideFromSearch(): () => void {
  const meta = document.createElement('meta');
  meta.name = 'robots';
  meta.content = 'noindex, nofollow';
  document.head.append(meta);
  return () => meta.remove();
}

/** Nos navegadores novos, `scrollTo` devolve uma Promise; aqui ela não sai. */
export function scrollToTop(): void {
  window.scrollTo(0, 0);
}

export function onReturnToTab(listener: () => void): () => void {
  const check = () => {
    if (document.visibilityState === 'visible') listener();
  };
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
}
