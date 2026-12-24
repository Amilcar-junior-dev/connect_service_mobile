import { Company } from '~/models/company.model';

export interface SectionProps {
  company: Company;
  isOpen: boolean;
  onToggle: () => void;
}
