---
name: diagramar
description: Manual skill triggered on demand. Instructs the agent how to write highly professional, styled, and readable Mermaid diagrams matching the project's design conventions.
---

# Skill: Diagramar (Arquitetura Visual)

Esta habilidade ensina o agente a gerar diagramas de fluxo e arquitetura usando a sintaxe nativa do Mermaid.js. Ela só deve ser ativada sob demanda, quando o desenvolvedor solicitar a criação de um fluxo visual.

## Regras de Execução e Layout:

1. **Somente Código Mermaid:**
   - O agente deve gerar e salvar apenas o código de texto puro do Mermaid (em arquivos `.mermaid` dentro de `.sdd/architecture/`). Não há necessidade de rodar scripts de compilação ou gerar imagens PNG/SVG, pois o desenvolvedor utilizará a extensão do IDE para visualizar e exportar.

2. **Organização por Camadas (Fronteiras com Subgraph):**
   - Agrupe elementos relacionados utilizando a sintaxe `subgraph` do Mermaid para demarcar limites do sistema (ex: Camada de UI, Camada de Negócio/ViewModel, Serviços Supabase, TurboModules Nativos).

3. **Uso Inteligente de Direção:**
   - **`graph TD` (Top-Down / Cima para Baixo):** Use para árvores de decisão, lógica condicional e fluxos de questionários.
   - **`graph LR` (Left-to-Right / Esquerda para Direita):** Use para processos lineares, pipelines de dados ou linhas do tempo simples.

4. **Formatação de Texto e Quebras de Linha:**
   - Evite caixas esticadas horizontalmente. Sempre insira tags `<br/>` para quebrar linhas de textos longos dentro dos nós, mantendo os blocos compactos e proporcionais.

5. **Design Visual, Cores e Legenda:**
   - **Paleta de Cores do Projeto:** Se o projeto possuir tokens de cores documentados (em `.sdd/spec.md`), a IA deve usá-los. Caso contrário, utilize a paleta padrão Slate/Blue:
     - UI / Telas: `#1e293b` (Borda: `#3b82f6`, Texto: `#f8fafc`)
     - Lógica / Decisões: `#0f172a` (Borda: `#a855f7`, Texto: `#f8fafc`)
     - Sucesso / Sincronização: `#1e1b4b` (Borda: `#10b981`, Texto: `#f8fafc`)
     - Erro / Falha: `#1e293b` (Borda: `#ef4444`, Texto: `#f8fafc`)
   - **Legenda Obrigatória:** Sempre inclua um pequeno bloco `subgraph Legend[Legenda]` no canto inferior do diagrama para explicar o significado de cada cor utilizada.
