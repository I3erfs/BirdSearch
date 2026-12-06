# BirdSearch

Plataforma colaborativa de registro e identificação de aves desenvolvida em TypeScript, Node.js, Prisma (SQLite) e React.

## Pré-requisitos
- Node.js `24.16.0` (registrado em `.nvmrc`)
- Git

## Instalação e verificação local
```bash
npm install
npm run check
```

## Comandos disponíveis
- `npm run typecheck`: valida a tipagem estrita do TypeScript sem gerar build.
- `npm test`: executa a suíte de testes automatizados com `node --test`.
- `npm run test:watch`: executa os testes em modo contínuo durante o desenvolvimento.
- `npm run check`: roda verificação de tipos e testes em sequência.

> **Estado atual:** configuração local e teste de ambiente (`BS-02`) ativos; o domínio e a persistência entram a partir de `BS-03`.
