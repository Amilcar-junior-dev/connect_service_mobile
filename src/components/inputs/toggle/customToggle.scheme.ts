export interface CustomToggleProps {
  value: boolean;
  onValueChange: (val: boolean) => void;
  containerClass?: string;
  label?: string;
  labelClass?: string;
  /** Nome lido pelo leitor de tela. Sem ele, usa `label`. */
  accessibilityLabel?: string;
}
