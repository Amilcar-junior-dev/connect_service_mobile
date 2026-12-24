// Muda a cada saída ou troca de conta. Quem busca dados compara a versão antes de
// gravar a resposta, para não mostrar a uma conta o que foi pedido por outra.
let version = 0;

export const getAccountVersion = (): number => version;

export const bumpAccountVersion = (): void => {
  version += 1;
};
