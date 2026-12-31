import type { HTMLAttributes } from 'react';

export interface FieldProps {
  name: string;
  label: string;
  value: string;
  error?: string;
  isOptional: boolean;
  isLocked: boolean;
  maxLength: number;
  onChange: (value: string) => void;
  type?: 'text' | 'tel' | 'email';
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  placeholder?: string;
  isLong?: boolean;
  isWide?: boolean;
}

export function Field(props: FieldProps) {
  const { name, label, value, error, isOptional, maxLength, onChange, type = 'text', inputMode, autoComplete, placeholder } = props;
  const id = `field-${name}`;
  const shared = {
    id,
    name,
    value,
    maxLength,
    readOnly: props.isLocked,
    placeholder,
    autoComplete: autoComplete ?? 'off',
    'aria-required': !isOptional,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
  return (
    <div className={`field ${error ? 'has-error' : ''} ${props.isWide ? 'is-wide' : ''}`}>
      <label htmlFor={id}>
        {label} {isOptional && <span>(opcional)</span>}
      </label>
      {props.isLong ? (
        <textarea {...shared} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input {...shared} type={type} inputMode={inputMode} onChange={(event) => onChange(event.target.value)} />
      )}
      {error && (
        <p className={`error`} id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
