import { Cover } from '~/components/Cover';
import { Picture } from '~/components/Picture';
import type { Company } from '~/models/page.model';
import type { CompanyLinks } from '~/utils/links';

interface CompanyHeaderProps {
  company: Company;
  header: { cover: string | null; logo: string | null; initials: string };
  links: CompanyLinks | null;
}

const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' };

export const CompanyHeader = ({ company, header, links }: CompanyHeaderProps) => (
  <header>
    <Cover image={header.cover} />
    <div className={`logo`}>
      <Picture src={header.logo}>
        <span aria-hidden="true">{header.initials}</span>
      </Picture>
    </div>
    <div className={`about`}>
      <h1>{company.name}</h1>
      {company.about && <p>{company.about}</p>}
      <div className={`facts`}>
        {links?.address && (
          <a href={links.address.href} {...EXTERNAL}>
            {links.address.label}
          </a>
        )}
        {links?.phone && <a href={links.phone.href}>{links.phone.label}</a>}
        {links?.email && <a href={links.email.href}>{links.email.label}</a>}
        {links?.instagram && (
          <a href={links.instagram} {...EXTERNAL}>
            Instagram
          </a>
        )}
        {links?.facebook && (
          <a href={links.facebook} {...EXTERNAL}>
            Facebook
          </a>
        )}
      </div>
    </div>
  </header>
);
