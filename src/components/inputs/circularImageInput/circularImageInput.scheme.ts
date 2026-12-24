import React from 'react';

export interface CircularImageInputProps {
  imageUri: string;
  onChangeImage: (uri: string, base64?: string) => void;
  onRemoveImage: () => void;
  /** Impede escolher, trocar e remover a foto. */
  disabled?: boolean;
  label?: string;
  description?: string;
  recommendation?: string;
  containerClass?: string;
  sizeClass?: string;
  iconSize?: number;
  placeholderIcon?: React.ReactNode;
}
