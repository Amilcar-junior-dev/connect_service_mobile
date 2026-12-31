import { Picture } from './Picture';

interface CoverProps {
  image: string | null;
  isSmall?: boolean;
}

/** Sem foto, fica a cor da empresa. */
export const Cover = ({ image, isSmall = false }: CoverProps) => (
  <div className={`cover ${isSmall ? 'is-small' : ''}`}>
    <Picture src={image} />
  </div>
);
