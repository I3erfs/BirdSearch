# Backlog inicial — BirdSearch

Este backlog é evolutivo e reflete o desenvolvimento **individual** da plataforma colaborativa de registro e identificação de aves **BirdSearch**. O projeto inicia pela definição das regras de domínio e da Linguagem Ubíqua (`BS-01`), passando pela configuração local (`BS-02`), modelagem do núcleo puro e persistência (`BS-03`), até as fatias verticais de registro multimídia, identificação colaborativa e filtragem combinada. Os estados abaixo distinguem o que já foi especificado do que será implementado e validado incrementalmente.

## Objetivo da primeira entrega

Uma pessoa consegue criar conta e fazer login, acessar o Feed de Avistamentos, registrar uma ave conhecida (com foto) ou desconhecida (com foto, áudio ou desenho), sugerir ou votar em espécies para aves desconhecidas (promovendo-as automaticamente para conhecidas ao atingir consenso) e consultar registros combinando filtros por status (`Conhecida` / `Desconhecida`) e tipo de mídia (`Foto`, `Áudio` ou `Desenho`).

A navegação e o fluxo previsto estão em `USER-FLOW.md`: **Entrada (Login/Cadastro) → Feed de Avistamentos**, com acesso a **Novo Avistamento**, **Detalhe / Identificação Colaborativa** e **Meus Registros**.

## Definições e recorte inicial

* **Linguagem Ubíqua (`CONTEXT.md`):** Os termos oficiais são `Avistamento`, `Observador`, `Especie`, `Midia` (`FOTO`, `AUDIO`, `DESENHO`), `StatusIdentificacao` (`CONHECIDA`, `DESCONHECIDA`), `SugestaoIdentificacao` e `VotoConfirmacao`.
* **Evidência obrigatória:** Todo `Avistamento` exige exatamente uma `Midia` válida (foto, áudio ou desenho), data da observação e localidade (texto estruturado no MVP).
* **Consenso de identificação:** Um `Avistamento` registrado como `DESCONHECIDA` muda automaticamente para `CONHECIDA` quando uma `SugestaoIdentificacao` atinge $\ge 3$ votos de observadores distintos e maioria simples sobre sugestões concorrentes. O autor do avistamento não pode votar na própria postagem.
* **Armazenamento de mídia (Opcionalidade):** O upload de fotos, áudios e desenhos é isolado atrás da interface `RepositorioMidia`, utilizando armazenamento em disco local no MVP para manter a arquitetura desacoplada de serviços em nuvem.
* **Autenticação:** Cadastro e login com validação de senha e emissão de JWT. As mutações (criar avistamento, sugerir espécie, votar, editar/excluir) exigem sessão autenticada; a consulta pública do feed pode ser feita sem login, mas ações colaborativas requerem identidade validada.

## Como trabalhar com este backlog (Desenvolvimento Individual)

* Priorizar de cima para baixo, ajustando a ordem quando houver aprendizado técnico ou dependências.
* Puxar **uma fatia vertical por vez** (*WIP = 1*) e entregar incrementos demonstráveis. Modelagem do *Functional Core*, testes unitários, persistência e interface evoluem juntos.
* Usar os estados: `A refinar` → `Pronto` → `Em andamento` → `Em revisão` → `Concluído`.
* Considerar um item `Pronto` para desenvolvimento quando objetivo, critérios de aceite e dependências estiverem claros.
* Fazer uma revisão curta após cada incremento: executar a aplicação de ponta a ponta, validar os critérios de aceite com dados fictícios e reordenar o backlog se necessário.
* Registrar decisões relevantes em ADRs curtos em `docs/decisions/`: contexto, decisão, consequências e motivo para reconsiderá-la.
* Os tamanhos `P` e `M` são relativos e provisórios, não estimativas de prazo. Dividir itens que ficarem grandes durante o refinamento.

## Fila inicial priorizada

`BS-01` está **Pronto** para início imediato (alinhamento de fluxo, regras e `CONTEXT.md`). Os itens seguintes seguem a sequência recomendada: preparar ferramentas (`BS-02`), construir entidades e persistência do domínio (`BS-03`), estruturar a aplicação web (`BS-04`), proteger a API (`BS-05`) e entregar as fatias verticais principais (`BS-06` a `BS-09`). `BS-10` fica explícito como escopo descartado/substituído por YAGNI (reconhecimento automático de aves por IA e espectrogramas complexos).

| ID | Item | Tamanho | Depende de | Incremento |
| :--- | :--- | :--- | :--- | :--- |
| **BS-01** | Alinhar o primeiro fluxo, Linguagem Ubíqua e regras | P | — | 1 (Fundação) |
| **BS-02** | Configurar ferramentas locais e executor de testes | P | BS-01 | 1 (Fundação) |
| **BS-03** | Criar classes de domínio, mapeamento ORM e testes | M | BS-01, BS-02 | 1 (Núcleo Puro + Banco) |
| **BS-04** | Preparar e integrar frontend React e backend Express | M | BS-03 | 1 (Tracer Bullet) |
| **BS-05** | Cadastrar observadores, autenticar JWT e proteger rotas | M | BS-03, BS-04 | 1 (Segurança) |
| **BS-06** | Registrar e listar avistamentos de aves conhecidas e desconhecidas | M | BS-03, BS-04, BS-05 | 1 (Fatia Vertical Central) |
| **BS-07** | Sugerir espécies, votar e promover por consenso | M | BS-06 | 2 (Colaboração) |
| **BS-08** | Filtrar avistamentos por status, tipo de mídia e espécie | P | BS-06 | 2 (Descoberta) |
| **BS-09** | Editar e excluir próprios avistamentos | P | BS-06 | 2 (Consistência) |
| **BS-10** | Reconhecimento automático por IA e espectrograma (descartado) | — | — | Fora de escopo (YAGNI) |
| **BS-11** | Validar experiência de uso e acessibilidade do MVP | P | BS-07, BS-08, BS-09 | 2 (Validação) |
| **BS-12** | Configurar lint, GitHub Actions (CI) e verificação em clone limpo | P | BS-04 | Após estabilizar o fluxo |
| **BS-13** | Validar estratégia de persistência, mídias e publicação | P | BS-03, BS-06 | Antes de publicar |
| **BS-14** | Definir catalogo de espécies e taxonomia hierárquica | A estimar | BS-03 | Posterior |
| **BS-15** | Georreferenciamento e mapa de ocorrências | A estimar | BS-08 | Posterior |

---

## Detalhamento dos itens do backlog

### BS-01 — Alinhar o primeiro fluxo, Linguagem Ubíqua e regras
* **Estado:** Pronto.
* **Objetivo:** Reduzir dúvidas de domínio antes de escrever código, definindo vocabulário único, estados e regras de identificação.
* **Trabalho:** Registrar a Linguagem Ubíqua em `CONTEXT.md`; desenhar o fluxo simples de cadastro de avistamento (conhecido e desconhecido) e votação em `USER-FLOW.md`; produzir esboço de baixa fidelidade das telas principais.
* **Critérios de aceite:**
  * O fluxo descreve campos obrigatórios, formatos aceitos de mídia (`FOTO`, `AUDIO`, `DESENHO`), sucesso e erros comuns.
  * Estão definidos: diferença entre `CONHECIDA` e `DESCONHECIDA`, regra de consenso ($\ge 3$ votos distintos + maioria simples) e bloqueio de autovoto.
  * Há exemplos concretos de fluxo: registro de *"Bem-te-vi"* com foto (`CONHECIDA`) e registro de canto desconhecido em `.mp3` (`DESCONHECIDA`) promovido após 3 votos.
  * O escopo de armazenamento local de arquivos no MVP está explícito.

### BS-02 — Configurar ferramentas locais e executor de testes
* **Estado:** A refinar (próximo após BS-01).
* **Objetivo:** Disponibilizar ambiente TypeScript estrito, ORM e executor de testes automatizados localmente.
* **Trabalho:** Configurar `package.json`, TypeScript estrito (`tsconfig.json`), Prisma, executor `node:test`, `.gitignore` e `README.md` com comandos básicos.
* **Critérios de aceite:**
  * Dependências locais declaradas em `package.json` e `package-lock.json`, sem depender de instalações globais.
  * Versão de Node documentada e configuração TypeScript estrita (`strict: true`) ativa.
  * Scripts `test`, `test:watch`, `typecheck` e `check` configurados; `npm run check` executa sem erros.
  * `.gitignore` exclui `node_modules`, arquivos gerados, `.env`, bancos SQLite locais e pasta de uploads locais (`uploads/`), preservando `.env.example`, schema e migrations.
  * `README.md` resume instalação, comandos e limitações atuais.

### BS-03 — Criar classes de domínio, mapeamento ORM e testes
* **Estado:** A refinar.
* **Objetivo:** Construir o modelo executável do domínio (*Functional Core* puro, sem I/O) e a camada de persistência/repositórios verificáveis sem servidor HTTP ou frontend.
* **Trabalho:** Implementar entidades e regras puras (`Observador`, `Avistamento`, `SugestaoIdentificacao`, `VotoConfirmacao`), interface `RepositorioMidia`, schema Prisma, migrations iniciais, repositórios e testes unitários/integração.
* **Critérios de aceite:**
  * Classes/funções do núcleo puro validam criação de `Avistamento` (exigindo mídia, data válida e localidade; exigindo espécie se `CONHECIDA` e proibindo espécie inicial se `DESCONHECIDA`).
  * Regra pura de consenso (`avaliarConsenso`) testada isoladamente para: menos de 3 votos, empate entre espécies, tentativa de voto do próprio autor, voto duplicado do mesmo observador e promoção bem-sucedida para `CONHECIDA`.
  * Schema Prisma corresponde aos campos, tipos e relações das entidades; conversões entre domínio e persistência são explícitas.
  * Migrations versionadas criam as tabelas iniciais sem reescrever histórico; banco local ignorado no Git.
  * Testes unitários cobrem o *Functional Core*; testes de integração em SQLite temporário verificam repositórios e isolamento de dados sem tocar no banco de desenvolvimento.
  * Decisões sobre armazenamento de mídia e representação de datas/estados registradas em `docs/decisions/` (ADRs 0001 e 0002).

### BS-04 — Preparar e integrar frontend React e backend Express
* **Estado:** A refinar.
* **Objetivo:** Disponibilizar a aplicação web executável conectando frontend React/Vite ao backend Express e ao armazenamento local de mídias.
* **Trabalho:** Configurar servidor Express, middleware de upload de arquivos implementando `RepositorioMidia` (disco local), rota de healthcheck e esqueleto React com navegação entre Feed e Novo Avistamento.
* **Critérios de aceite:**
  * React, React DOM, Express e tipos TypeScript declarados como dependências locais; frontend e backend executam localmente.
  * Interface consulta uma rota de verificação do backend e trata estados de carregamento, sucesso e erro.
  * Arquivos de mídia enviados são servidos estaticamente pelo backend para exibição de imagens/desenhos e reprodução de áudio no navegador.
  * `.env.example` documenta variáveis sem segredos; `README.md` explica como rodar do zero em clone limpo.
  * `npm run check` continua executando verificação de tipos e testes existentes.

### BS-05 — Cadastrar observadores, autenticar JWT e proteger rotas
* **Estado:** A refinar.
* **Objetivo:** Garantir identidade dos observadores para autoria de avistamentos, unicidade de votos e proteção contra edição/exclusão indevida.
* **Trabalho:** Implementar cadastro (`POST /api/auth/register`), login (`POST /api/auth/login`) com hash de senha e emissão de JWT, middleware de autenticação e validação de sessão no carregamento do frontend.
* **Critérios de aceite:**
  * Cadastro valida e-mail/username únicos e senha mínima; login emite JWT válido.
  * Rotas de escrita (`POST`, `PATCH`, `DELETE`) rejeitam requisições sem token válido (`401`).
  * O servidor extrai o `observadorId` exclusivamente do token validado, nunca do corpo da requisição.
  * Ao recarregar a página, o frontend valida o token armazenado antes de liberar ações autenticadas; logout limpa a sessão.
  * Testes com dois observadores provam que um não pode editar ou excluir o avistamento do outro.

### BS-06 — Registrar e listar avistamentos de aves conhecidas e desconhecidas
* **Estado:** A refinar.
* **História:** Como observador, quero registrar avistamentos com foto, áudio ou desenho (informando a espécie ou marcando como desconhecida) e visualizar o feed para compartilhar e consultar registros.
* **Trabalho:** Implementar `POST /api/avistamentos` (com upload multipart), `GET /api/avistamentos`, formulário React com alternância entre `Conhecida` e `Desconhecida` e cartões de feed com visualizador de imagem e player de áudio HTML5.
* **Critérios de aceite:**
  * Permite selecionar tipo de mídia (`FOTO`, `AUDIO`, `DESENHO`), anexar arquivo válido, informar data, localidade e indicar se a espécie é conhecida ou desconhecida.
  * O servidor rejeita uploads sem mídia, formatos não suportados ou registro `CONHECIDA` sem nome de espécie, mesmo fora do formulário.
  * Ao salvar, o avistamento aparece no topo do feed e permanece após recarregar a página.
  * Cartões exibem visualmente o badge de status (`Conhecida` vs. `Desconhecida`), a mídia (tag `<img>` ou `<audio controls>`), localidade, data e observador.
  * Há estados claros de carregamento, feed vazio, erro e bloqueio de duplo clique durante o envio.
  * Testes cobrem o fluxo completo de criação e listagem para ambos os status e tipos de mídia.

### BS-07 — Sugerir espécies, votar e promover por consenso
* **Estado:** A refinar.
* **História:** Como observador da comunidade, quero sugerir espécies ou votar em sugestões existentes em avistamentos desconhecidos para ajudar a identificar a ave.
* **Trabalho:** Implementar `POST /api/avistamentos/:id/sugestoes` e `POST /api/sugestoes/:id/votos`, conectando a função pura `avaliarConsenso` do domínio e atualizando a tela de detalhes do avistamento.
* **Critérios de aceite:**
  * Permite submeter uma nova `SugestaoIdentificacao` apenas em avistamentos com status `DESCONHECIDA` (criando automaticamente o primeiro voto do proponente).
  * Permite que outros observadores registrem um `VotoConfirmacao` único por sugestão.
  * Bloqueia no servidor tentativas do autor do avistamento sugerir/votar no próprio registro ou de um usuário votar duas vezes na mesma sugestão.
  * Ao atingir $\ge 3$ votos distintos e maioria simples, o avistamento muda automaticamente para `CONHECIDA` e passa a exibir a espécie vencedora como oficial.
  * Testes de integração validam o ciclo completo desde o registro desconhecido até a promoção automática por consenso.

### BS-08 — Filtrar avistamentos por status, tipo de mídia e espécie
* **Estado:** A refinar.
* **História:** Como observador, quero combinar filtros por status (`Conhecida` ou `Desconhecida`), tipo de mídia (`Foto`, `Áudio`, `Desenho`) e texto de espécie/local para encontrar rapidamente registros específicos ou aves precisando de ajuda.
* **Trabalho:** Estender `GET /api/avistamentos` com query params combináveis (`status`, `tipoMidia`, `busca`), isolando a regra de composição de filtros sem duplicação, e adicionar barra de filtros no frontend.
* **Critérios de aceite:**
  * É possível aplicar filtros individuais ou combinados (ex.: `status=DESCONHECIDA` + `tipoMidia=AUDIO`).
  * A busca textual filtra por nome da espécie ou localidade de forma case-insensitive.
  * A lista e a contagem de resultados refletem a combinação ativa; limpar filtros restaura o feed completo.
  * Testes automatizados cobrem combinações de filtros, resultados vazios e entradas inválidas de filtro.

### BS-09 — Editar e excluir próprios avistamentos
* **Estado:** A refinar.
* **História:** Como observador, quero corrigir dados ou excluir um avistamento que registrei por engano para manter a qualidade dos meus registros.
* **Trabalho:** Implementar `PATCH /api/avistamentos/:id` e `DELETE /api/avistamentos/:id` (removendo também o arquivo físico via `RepositorioMidia`), com modal/diálogo de confirmação na interface.
* **Critérios de aceite:**
  * Apenas o observador criador visualiza e executa ações de edição e exclusão; servidor retorna `403` para terceiros.
  * A edição aplica as mesmas regras de validação da criação.
  * A exclusão exige confirmação explícita na interface e remove o arquivo de mídia associado do armazenamento local.
  * Lista é atualizada imediatamente após sucesso; falhas exibem mensagem clara sem mascarar erros.

### BS-10 — Reconhecimento automático por IA e espectrograma (substituído / descartado)
* **Estado:** Não implementado (descartado pelo princípio YAGNI).
* **Justificativa:** Ideias iniciais de classificação automática de aves por visão computacional/áudio e geração de espectrogramas foram descartadas do escopo do produto porque fogem da proposta colaborativa humana e adicionam complexidade técnica desproporcional ao projeto individual. Não contar este item como pendência técnica.

### BS-11 — Validar experiência de uso e acessibilidade do MVP
* **Estado:** A refinar.
* **Objetivo:** Verificar o funcionamento real do sistema antes da entrega final e transformar falhas encontradas em ajustes priorizados.
* **Critérios de aceite:**
  * Execução de roteiro completo com dados fictícios: cadastrar conta, registrar ave conhecida com foto, registrar ave desconhecida com áudio, logar com segunda/terceira contas para votar até promover a espécie, filtrar por áudio desconhecido e excluir um registro.
  * Verificação de navegação por teclado, rótulos acessíveis nos formulários, funcionamento do player de áudio e responsividade em tela pequena.
  * Problemas encontrados documentados e corrigidos antes do encerramento.

### BS-12 — Configurar lint, GitHub Actions (CI) e verificação em clone limpo
* **Estado:** A refinar.
* **Objetivo:** Garantir reprodutibilidade do projeto e automação das verificações de qualidade no repositório GitHub.
* **Critérios de aceite:**
  * Comando `npm run lint` configurado para TypeScript e React.
  * Workflow de CI no GitHub Actions executa instalação via `npm ci`, `lint`, `typecheck`, `test` e `build` a cada push/PR.
  * Testes de integração rodam em banco descartável sem depender de arquivos locais.
  * Validação completa executada a partir de um clone limpo seguindo apenas as instruções do `README.md`.

### BS-13 — Validar estratégia de persistência, mídias e publicação
* **Estado:** A refinar.
* **Objetivo:** Documentar como o banco SQLite e o armazenamento local de mídias se comportam e o que seria necessário para publicação em nuvem.
* **Critérios de aceite:**
  * ADR documenta a estratégia atual (SQLite + disco local via `RepositorioMidia`) e o caminho de migração para PostgreSQL + Object Storage (S3/R2) em ambiente serverless/cloud.
  * Comandos de backup/reset do banco e mídias de demonstração estão documentados no `README.md`.

---

## Modelo persistido proposto (Referência para BS-03)

O schema definitivo será versionado em `prisma/schema.prisma`. Esta tabela resume as entidades planejadas para o domínio:

| Entidade | Campos persistidos | Responsabilidade |
| :--- | :--- | :--- |
| **`Observador`** | `id`, `nome`, `email`, `username`, `passwordHash`, `createdAt` | Proprietário dos avistamentos e autor de sugestões e votos. |
| **`Avistamento`** | `id`, `observadorId`, `status`, `especieOficial?`, `tipoMidia`, `midiaUrl`, `localidade`, `dataObservacao`, `observacoes?`, `createdAt` | Registro principal da observação. `status` é `CONHECIDA` ou `DESCONHECIDA`. |
| **`SugestaoIdentificacao`** | `id`, `avistamentoId`, `proponenteId`, `nomePopular`, `nomeCientifico?`, `createdAt` | Proposta de espécie vinculada a um avistamento `DESCONHECIDA`. |
| **`VotoConfirmacao`** | `id`, `sugestaoId`, `observadorId`, `createdAt` | Registro único (`@@unique([sugestaoId, observadorId])`) de apoio a uma sugestão. |

### Restrições centrais a garantir no domínio e no banco

* **Consistência de status:** `Avistamento` com status `CONHECIDA` exige `especieOficial` preenchida; `DESCONHECIDA` exige `especieOficial` nula até a promoção por consenso.
* **Integridade de mídia:** `tipoMidia` restrito a `FOTO`, `AUDIO` ou `DESENHO`, sempre acompanhado de `midiaUrl` válida.
* **Unicidade e imparcialidade de votos:** Restrição única `(sugestaoId, observadorId)` no banco + validação no domínio impedindo o `observadorId` dono do `Avistamento` de sugerir ou votar no próprio registro.
* **Contagem derivada:** O total de votos de cada sugestão e a definição de consenso são calculados a partir dos registros de `VotoConfirmacao`, evitando colunas de contador dessincronizadas.

---

## Estrutura de código inicial proposta

```text
frontend/                   Aplicação React + Vite
  src/
    features/
      avistamentos/         Feed, filtros combinados, formulário e detalhe/votação
      auth/                 Login, cadastro e contexto de sessão JWT
    components/             Player de áudio, visualizador de mídia e layout base
src/                        Backend Node.js + Express
  domain/
    avistamentos/           Functional Core puro (validações, consenso, filtros)
  modules/
    avistamentos/           Rotas HTTP, controllers e integração com repositórios
    auth/                   Cadastro, login, JWT e middleware de proteção
  storage/                  Interface RepositorioMidia e implementação disco local
  db/                       Configuração do Prisma Client
prisma/
  schema.prisma
  migrations/
docs/
  BACKLOG.md
  CONTEXT.md
  USER-FLOW.md
  decisions/                ADRs curtos (0001-midia-local.md, 0002-consenso.md, etc.)
```

---

## Definição de concluído (Individual)

Como o projeto é desenvolvido individualmente, cada item só é marcado como `Concluído` quando:

1. Todos os seus critérios de aceite foram atendidos e testados manualmente na interface/API.
2. O próprio autor realizou uma auto-revisão do diff (`git diff`) verificando aderência à Linguagem Ubíqua (`CONTEXT.md`) e ausência de regras de negócio vazando para rotas HTTP ou componentes React.
3. As verificações automatizadas (`npm run check`: `typecheck` + `test`) passam integralmente.
4. Regras de negócio (consenso, validação de mídia, bloqueio de autovoto, filtros) possuem testes unitários e/ou de integração dedicados.
5. Mudanças de banco incluem migration versionada e a documentação afetada (`README.md`, `BACKLOG.md`, ADRs) foi atualizada.

---

## Próximos candidatos — ainda sem detalhamento

Reordenar após validar o MVP (`BS-11`). Não criar tabelas ou abstrações antecipadas para estes temas:

| Tema | Próxima pergunta a responder |
| :--- | :--- |
| **Catálogo taxônomico (`BS-14`)** | Vale integrar uma lista oficial de aves brasileiras (ex.: CBRO) para autocompletar nomes populares e científicos? |
| **Mapa e coordenadas (`BS-15`)** | Além do nome da localidade, vale capturar latitude/longitude opcional para filtrar por região? |
| **Múltiplas mídias por avistamento** | Um único avistamento precisa suportar foto + áudio simultaneamente no futuro? |
| **Perfil e lista de espécies observadas** | O observador precisa de uma página consolidando todas as espécies diferentes que já registrou (*Life List*)? |

---

## Próximo passo sugerido

Concluir **BS-01** salvando `docs/CONTEXT.md` e `docs/USER-FLOW.md`; em seguida executar **BS-02** (setup local de TypeScript, Prisma e `node:test`) e **BS-03** (entidades puras de `Avistamento` e testes unitários da regra de consenso antes de subir o servidor Express em **BS-04**).
