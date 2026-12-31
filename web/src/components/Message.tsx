import type { ReactNode } from 'react';

interface MessageProps {
  title: string;
  text?: string;
  children?: ReactNode;
}

/** Tela inteira com uma mensagem só. */
export const Message = ({ title, text, children }: MessageProps) => (
  <main className={`page message`}>
    <h1 className={`title`}>{title}</h1>
    {text && <p>{text}</p>}
    {children}
  </main>
);

export const NotFound = () => <Message title="Página não encontrada" text="Confira o endereço com o estabelecimento." />;

export const Loading = () => (
  <main className={`page skeleton`} aria-busy="true">
    <p className={`visually-hidden`} role="status">
      Carregando
    </p>
    <div className={`cover`} />
    <div className={`body`}>
      <div>
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  </main>
);
