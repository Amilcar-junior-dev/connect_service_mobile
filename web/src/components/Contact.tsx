import type { CompanyLinks } from '~/utils/links';

/** Como falar com o estabelecimento. Sem contato cadastrado, só orienta. */
export function Contact({ links }: { links: CompanyLinks | null }) {
  if (!links?.phone && !links?.email) return <p className={`note`}>Fale com o estabelecimento.</p>;
  return (
    <div className={`stack`}>
      {links.phone && (
        <a className={`button secondary`} href={links.phone.href}>
          Ligar para {links.phone.label}
        </a>
      )}
      {links.email && (
        <a className={`button secondary`} href={links.email.href}>
          Escrever para {links.email.label}
        </a>
      )}
    </div>
  );
}
