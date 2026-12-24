export interface CoverImageInputProps {
  imageUri: string;
  onChangeImage: (uri: string, base64?: string) => void;
  onRemoveImage: () => void;
  label?: string;
  containerClass?: string;
}
