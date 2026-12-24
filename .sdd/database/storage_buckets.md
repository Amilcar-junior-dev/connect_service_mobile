# Arquivos (Supabase Storage)

Existe um só bucket: `company-assets`, público para leitura pelo endereço da imagem.

| Pasta | Conteúdo |
|---|---|
| `{company_id}/profile/` | foto do dono |
| `{company_id}/services/` | capas de serviços |
| `{company_id}/employees/` | fotos da equipe |
| `{company_id}/clients/` | fotos de clientes |
| `{company_id}/branding/` | logo e capa da empresa |

- Cada dono só envia, troca, lista e apaga na pasta da própria empresa.
- **Risco conhecido:** quem tiver o endereço exato de uma foto de cliente consegue abri-la. O endereço não é listado em lugar público. Avaliar bucket privado antes do lançamento.
