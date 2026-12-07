# ADR-0001: Arquitetura Modular Monolítica, Stack TypeScript e Persistência SQLite

- **Status:** Aceito
- **Data:** 2026-12-07
- **Contexto:** Etapa inicial de definição arquitetural (`BS-01`)

---

## 1. Contexto e Problema

O **BirdSearch** é uma plataforma colaborativa de registro e identificação de aves desenvolvida individualmente para atender requisitos acadêmicos de engenharia de software. O sistema exige:

- Regras de negócio rigorosas (máquina de estados de identificação, consenso por votos, autoridade exclusiva do autor, isolamento multi-tenant, moderação automática por limiar e notificações);
- Alta cobertura de testes automatizados (TDD) executáveis de forma rápida e determinística;
- Facilidade de execução local por avaliadores sem dependência de serviços externos pagos, containers complexos ou bancos em nuvem.

## 2. Decisão Arquitetural

Adotar uma **arquitetura monolítica modular** organizada sob o padrão **Functional Core / Imperative Shell**, utilizando:

- **Runtime e Linguagem:** Node.js `24.16.0` (LTS) com TypeScript em modo estrito (`strict: true`).
- **Executor de Testes:** `node:test` e `node:assert/strict` nativos do Node.js (zero frameworks pesados de teste).
- **Backend HTTP:** Express com validação explícita de entrada e injeção de dependências via interfaces de repositório.
- **Persistência e ORM:** Prisma ORM com **SQLite** em arquivo local (`prisma/dev.db`) e armazenamento local de mídias (`uploads/`).
- **Frontend:** React + Vite consumindo a API REST JSON do monolito.

## 3. Justificativa

1. **Núcleo Funcional Puro (`src/domain/`):** Todas as invariantes de negócio (transições `DESCONHECIDO` $\leftrightarrow$ `NOMEADO`, unicidade de votos, contagem de denúncias e verificação de `tenantId`) são implementadas como funções puras sem dependência de Express ou Prisma. Isso permite testar 100% das regras em milissegundos.
2. **Reprodutibilidade com SQLite + Prisma:** O banco SQLite viaja como um único arquivo local configurado por migrações versionadas do Prisma, eliminando falhas de configuração de ambiente durante avaliações.
3. **Evolução Segura:** O uso de interfaces explícitas para repositórios e armazenamento de arquivos permite migrar para PostgreSQL e object storage (S3/R2) futuramente sem alterar uma única linha da camada de domínio.

## 4. Consequências

- **Positivas:** Feedback instantâneo no ciclo TDD (`npm run check`), tipagem ponta a ponta e baixo custo operacional para um desenvolvedor solo.
- **Trade-offs:** Concorrência de escrita em SQLite é limitada comparada a bancos cliente-servidor, o que é aceitável para o escopo atual e mitigado pelo isolamento transacional via Prisma.