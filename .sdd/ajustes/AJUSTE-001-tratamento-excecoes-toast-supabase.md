# AJUSTE-001: Tratamento e Sanitização de JSON Bruto do Supabase no Toast

---

## 📌 Contexto & Descrição do Problema
Quando ocorre um erro não mapeado ou exceção de rede/servidor na comunicação com o Supabase (por exemplo, quando o projeto está pausado, timeout de conexão ou retorno de erro interno HTTP 500/503 com payload serializado), o Toast de feedback exibe na tela do usuário a string inteira de JSON bruto (ex: `{"message": "...", "status": 503, "error_description": "..."}`).

Esse comportamento quebra a experiência do usuário (UX), poluindo a tela com dados técnicos ilegíveis para o cliente final.

---

## 🔍 Causa Raiz Identificada
No arquivo [`src/utils/errorMapper.ts`](../../src/utils/errorMapper.ts):
1. Quando a mensagem bruta recebida é uma string serializada em JSON (ex: `rawMessage = '{"code":500,"msg":"Internal Server Error"}'`), o código atual tenta apenas aplicar `.toLowerCase()` ou cai no fallback final:
   ```typescript
   return {
     title: 'Ops!',
     description: rawMessage || 'Ocorreu um erro inesperado. Tente novamente em instantes.',
   };
   ```
2. Se `rawMessage` for o JSON inteiro ou uma stack trace do client HTTP, o fallback entrega a string crua para o `useToastStore`, estourando a caixa do Toast na tela.

---

## 🛠️ Solução Proposta & Especificação Técnica

### 1. Parser Seguro de JSON no `errorMapper.ts`
Implementar uma função interna de deserialização segura:
- Se a mensagem começar com `{` ou `[`, tentar executar `JSON.parse()`.
- Extrair recursivamente campos amigáveis como `.message`, `.error_description`, `.msg` ou `.hint`.
- Se o conteúdo ainda for técnico (ex: referências a SQL, Postgres, HTTP status, tokens ou URLs), substituir automaticamente por uma mensagem amigável genérica em pt-BR.

### 2. Tratamento Específico para Erros de Servidor / Instância Indisponível
- Adicionar detecção para status HTTP `503`, `502`, `504` ou textos como `project paused`, `service unavailable`, `failed to parse json`:
  - **Título:** `"Serviço Temporariamente Indisponível"`
  - **Descrição:** `"Nossos servidores estão em manutenção ou inicializando. Por favor, tente novamente em alguns instantes."`

### 3. Limite de Caracteres no Toast (`useToastStore` ou `ToastContainer`)
- Garantir um truncamento visual seguro (ex: no máximo 140 caracteres com reticências `...`) para prevenir que qualquer mensagem anormal quebre o layout da tela.

---

## 🎯 Critérios de Aceite (AC)
- [ ] **AC-01:** O Toast **nunca** deve exibir chaves JSON (`{ "message": ... }`), código SQL ou stack trace para o usuário.
- [ ] **AC-02:** Erros serializados em string JSON devem ser parseados e sua mensagem interna traduzida/sanitizada.
- [ ] **AC-03:** Em caso de falha completa de parsing ou erro 500/503 do backend, exibir mensagem padronizada em português.
- [ ] **AC-04:** Suíte de testes unitários em `src/utils/errorMapper.test.ts` cobrindo payloads de JSON bruto, status 503 e objetos aninhados.

---

## 🧪 Cenários de Testes TDD Planejados
```typescript
describe('mapSupabaseAuthError - Sanitização e JSON Parsing', () => {
  it('deve extrair a mensagem amigável quando receber uma string JSON serializada', () => {
    const rawJsonError = JSON.stringify({ message: 'Invalid login credentials' });
    const result = mapSupabaseAuthError(rawJsonError);
    expect(result.title).toBe('Credenciais Inválidas');
    expect(result.description).not.toContain('{');
  });

  it('deve retornar mensagem amigável de manutenção para erro 503/serviço indisponível', () => {
    const error503 = '{"error":"service_unavailable","status":503}';
    const result = mapSupabaseAuthError(error503);
    expect(result.title).toBe('Serviço Temporariamente Indisponível');
  });

  it('deve cair no fallback amigável quando a string for um JSON técnico não reconhecido', () => {
    const weirdJson = '{"code":"PGRST116","details":"The result contains 0 rows"}';
    const result = mapSupabaseAuthError(weirdJson);
    expect(result.description).toBe('Ocorreu um erro inesperado. Tente novamente em instantes.');
  });
});
```
