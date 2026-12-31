# Regras de Negócio: Autenticação & Segurança (`Auth`)

## 1. Login Tradicional (E-mail e Senha)
- O login é realizado contra o serviço de autenticação do **Supabase** (`supabase.auth.signInWithPassword`).
- Em caso de sucesso, o token de acesso e os dados do usuário são salvos reativamente na store `useAuthStore` (persistida com MMKV).

## 2. Recuperação de Senha
- É acionada via modal `RECOVER_PASSWORD`.
- Envia um e-mail com `redirectTo: 'connectservice://reset-password'`.
- O app captura o Deep Link e abre a tela de redefinição de senha (`reset-password`).

## 3. Biometria
Não existe no código e fica para depois da V1 (P06).

