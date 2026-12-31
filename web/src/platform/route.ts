export type Route =
  | { screen: 'booking'; slug: string; serviceId: string | null }
  | { screen: 'manage'; code: string }
  | { screen: 'notFound' };

const decode = (text: string): string | null => {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
};

export function readRoute(url: URL = new URL(window.location.href)): Route {
  const [slug, page, ...rest] = url.pathname.split('/').filter(Boolean).map(decode);
  if (!slug || rest.length) return { screen: 'notFound' };
  if (page === undefined) return { screen: 'booking', slug, serviceId: url.searchParams.get('service') };
  return page === 'agendamento' ? { screen: 'manage', code: url.hash.slice(1) } : { screen: 'notFound' };
}

/** Link que o cliente guarda. O código fica depois do "#", parte que o navegador não envia ao servidor. */
export const manageUrl = (slug: string, code: string): string =>
  `${window.location.origin}/${encodeURIComponent(slug)}/agendamento#${code}`;

const stepOf = (state: unknown): number => {
  const step = (state as { step?: unknown } | null)?.step;
  return typeof step === 'number' ? step : 0;
};

export const history = {
  currentStep: (): number => stepOf(window.history.state),
  pushStep: (step: number): void => window.history.pushState({ step }, ''),
  replaceStep: (step: number): void => window.history.replaceState({ step }, ''),
  back: (steps: number): void => window.history.go(-steps),
  /** Cada etapa abre no topo ou no aviso. Sem isto, o navegador volta à rolagem antiga e esconde o aviso. */
  keepScroll(): () => void {
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = 'auto';
    };
  },
  /** Volta para a entrada da primeira etapa. Ao recarregar no meio, as entradas das etapas ainda existem. */
  toFirstStep(): Promise<void> {
    const steps = stepOf(window.history.state);
    history.replaceStep(0);
    if (!steps) return Promise.resolve();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        window.removeEventListener('popstate', finish);
        resolve();
      };
      const timer = setTimeout(finish, 500);
      window.addEventListener('popstate', finish);
      window.history.go(-steps);
    });
  },
  /** Troca o endereço sem recarregar, para o link ficar no navegador mesmo sem copiar. */
  replaceUrl: (url: string): void => window.history.replaceState(null, '', url),
};

export function onHistoryChange(listener: () => void): () => void {
  window.addEventListener('popstate', listener);
  window.addEventListener('hashchange', listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener('hashchange', listener);
  };
}
