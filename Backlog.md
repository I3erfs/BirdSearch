# Backlog inicial — BirdSearch

Este backlog é evolutivo e reflete o desenvolvimento **individual** da plataforma colaborativa de registro e identificação de aves **BirdSearch**. O projeto inicia pelo alinhamento da Linguagem Ubíqua e das regras de domínio (`BS-01`), passando pela configuração do ambiente (`BS-02`), modelagem do núcleo puro e persistência (`BS-03`), até as fatias verticais da interface com abas superiores por formato (`Fotos`, `Áudios`, `Desenhos`, `Texto`), barra lateral de status (`Geral`, `Desconhecido`, `Nomeado`), fluxo colaborativo de `Sugestoes` ranqueadas por *upvotes* e aceitação pelo autor, `Comentarios` abaixo, perfil social e configurações do site.

## Objetivo da primeira entrega (MVP)

Uma pessoa consegue criar conta e fazer login, navegar pela página inicial alternando na barra lateral entre **`Geral`**, **`Desconhecido`** e **`Nomeado`**, alternar nas abas superiores entre **`Fotos`**, **`Áudios`**, **`Desenhos`** e **`Texto`** (visualizando grades compactas de 30 itens até o limite de 100), publicar uma **`Observacao`** com até 10 mídias ou texto puro e metadados de campo, propor **`Sugestoes`** e votar (*upvotes*) para ranquear a *"Mais votada"*, aceitar uma sugestão (marcando-a com o selo verde **"Identificação Aceita"**) ou nomear manualmente a espécie se for o autor, comentar, curtir, salvar observações de forma privada no perfil, seguir outros observadores e alternar o **Modo Escuro** em Configurações.

A navegação prevista está em `USER-FLOW.md`: **Entrada (Login/Cadastro) → Feed Principal** (com abas superiores de mídia/texto e barra lateral de status/ordenação), **Nova Observação**, **Detalhe da Observação**, **Perfil** (abas verticais `Observações`, `Comentários` e `Salvos` privados + `Seguidores`/`Seguindo`) e **Configurações**.

## Definições e recorte inicial

* **Linguagem Ubíqua (`CONTEXT.md`):** Termos oficiais: `Observacao`, `Observador`, `Especie`, `StatusIdentificacao` (`DESCONHECIDO`, `NOMEADO`), `Midia` (`FOTO`, `AUDIO`, `DESENHO`), `Sugestao`, `VotoSugestao`, `Comentario`, `ObservacaoSalva` e `Denuncia`.
* **Dois Caminhos Exclusivos do Autor para `NOMEADO`:** Apenas o `Observador` autor da `Observacao` pode mudar o status de `DESCONHECIDO` para `NOMEADO`:
  1. Clicando em **"Aceitar sugestão"** em uma proposta da comunidade (preenche `especie` automaticamente, muda para `NOMEADO` e marca a sugestão com o selo verde **"Identificação Aceita"**); ou
  2. Editando manualmente a `Observacao`, mudando o status para `NOMEADO` e digitando o nome da `Especie`.
* **Votação e Ranqueamento de `Sugestoes`:** Enquanto a `Observacao` estiver `DESCONHECIDO`, observadores autenticados podem votar (*upvote*, sem autovoto) nas `Sugestoes`. As `Sugestoes` aparecem no topo (acima dos `Comentarios`) ordenadas por *upvotes* decrescentes, destacando a líder como **"Mais votada"** (e fixando a sugestão com selo **"Identificação Aceita"** no topo absoluto após a aceitação).
* **Multimídia e Visão de Texto:** Uma `Observacao` aceita de `0` a `10` mídias (validadas por *MIME type* real e tamanho no servidor). Se tiver `0` mídias, exige descrição escrita e aparece na aba **`Texto`**. Se tiver foto e áudio, aparece nas abas **`Fotos`** e **`Áudios`**, mas ambas abrem a mesma `Observacao`.
* **Paginação Compacta:** Nas abas superiores, os cartões compactos carregam lotes de **30 itens por vez** até o limite de **100 itens** carregados na sessão.
* **Ordenação e Visualização Única:** Na visão `Desconhecido`, além de *Mais recentes*, *Mais curtidas* e *Mais vistos* (1 visualização contabilizada por usuário autenticado), existe o filtro **"Sem sugestões ainda"**.
* **Moderação e Privacidade:** Botão para denunciar `Observacao` no próprio post (ocultação preventiva ao atingir 3 denúncias de usuários distintos). No perfil, edição de foto/nome ocorre na própria tela e a aba **`Salvos`** só é visível para o dono do perfil.
* **Notificações e Configurações:** Sininho no topo notifica apenas **nova sugestão na sua observação**, **sugestão sua aceita pelo autor** e **novo seguidor**. A área de **Configurações** contempla **Modo Escuro** e **Alteração de Senha**.
* **Armazenamento de Mídia:** Isolado atrás da interface `RepositorioMidia` (disco local no MVP).

## Como trabalhar com este backlog (Desenvolvimento Individual)

* Priorizar de cima para baixo, ajustando a ordem quando houver aprendizado técnico ou dependências.
* Puxar **uma fatia vertical por vez** (`WIP = 1`) e entregar incrementos demonstráveis. Modelagem do *Functional Core*, testes unitários, persistência e interface evoluem juntos.
* Usar os estados: `A refinar` → `Pronto` → `Em andamento` → `Em revisão` → `Concluído`.
* Considerar um item `Pronto` para desenvolvimento quando objetivo, critérios de aceite e dependências estiverem claros.
* Fazer uma revisão curta após cada incremento: executar a aplicação de ponta a ponta, validar os critérios de aceite com dados fictícios e reordenar o backlog se necessário.
* Registrar decisões relevantes em ADRs curtos em `docs/decisions/`: contexto, decisão, consequências e motivo para reconsiderá-la.
* Os tamanhos `P` e `M` são relativos e provisórios, não estimativas de prazo. Dividir itens que ficarem grandes durante o refinamento.

## Fila inicial priorizada

`BS-01` está **Pronto** para encerramento com `CONTEXT.md` e `docs/BACKLOG.md` alinhados. Os itens `BS-02` a `BS-12` compõem o produto principal e sua estabilização. Os itens `BS-13` a `BS-18` registram os **acréscimos opcionais (bônus)** deliberadamente adiados para depois do núcleo funcional estar entregue e testado.

| ID | Item | Tamanho | Depende de | Incremento |
| :--- | :--- | :--- | :--- | :--- |
| **BS-01** | Alinhar o primeiro fluxo, Linguagem Ubíqua e regras | P | — | 1 (Fundação) |
| **BS-02** | Configurar ferramentas locais e executor de testes | P | BS-01 | 1 (Fundação) |
| **BS-03** | Criar classes de domínio, mapeamento ORM e testes | M | BS-01, BS-02 | 1 (Núcleo Puro + Banco) |
| **BS-04** | Preparar e integrar frontend React e backend Express | M | BS-03 | 1 (Tracer Bullet) |
| **BS-05** | Cadastrar observadores, autenticar JWT e proteger rotas | M | BS-03, BS-04 | 1 (Segurança) |
| **BS-06** | Publicar e editar observações multimídia/texto (até 10 mídias) | M | BS-03, BS-04, BS-05 | 1 (Fatia Vertical Central) |
| **BS-07** | Navegar por abas superiores (Fotos/Áudios/Desenhos/Texto) e filtros laterais | M | BS-06 | 2 (Descoberta e Visualização) |
| **BS-08** | Propor sugestões com upvotes, aceitar identificação (selo verde) e comentar | M | BS-06 | 2 (Núcleo Colaborativo) |
| **BS-09** | Gerenciar perfil social, observações salvas privadas e notificações | M | BS-06, BS-08 | 2 (Social e Perfil) |
| **BS-10** | Denunciar observações no post e configurar Modo Escuro / Senha | P | BS-05, BS-06 | 2 (Moderação e Preferências) |
| **BS-11** | Validar experiência de uso e acessibilidade do MVP | P | BS-07, BS-08, BS-09, BS-10 | 2 (Validação) |
| **BS-12** | Configurar lint, GitHub Actions (CI) e verificação em clone limpo | P | BS-04 | Após estabilizar o fluxo |
| **BS-13** | Bônus: Ordenação por prioridade de reputação no feed | A estimar | BS-08 | Bônus (Reputação) |
| **BS-14** | Bônus: Catálogo oficial de espécies com busca e normalização | A estimar | BS-08 | Bônus (Catálogo) |
| **BS-15** | Bônus: Espectrograma visual automático nos arquivos de áudio | A estimar | BS-06 | Bônus (Áudio) |
| **BS-16** | Bônus: Rascunho automático local (`localStorage`) no formulário | P | BS-06 | Bônus (Resiliência) |
| **BS-17** | Bônus: Bando (grupos temáticos por família ou região) | A estimar | BS-09 | Bônus (Comunidades) |
| **BS-18** | Bônus: Busca de registros semelhantes por IA (imagem e áudio) | A estimar | BS-06, BS-14 | Bônus (IA) |

## Detalhamento dos itens do backlog

### BS-01 — Alinhar o primeiro fluxo, Linguagem Ubíqua e regras

* **Estado:** Pronto.
* **Objetivo:** Reduzir dúvidas de domínio antes de escrever código, definindo vocabulário único (`Observacao`), estados (`DESCONHECIDO` e `NOMEADO`), formatos (`FOTO`, `AUDIO`, `DESENHO`, `TEXTO`) e regras de votação e aceitação de sugestões.
* **Trabalho:** Registrar a Linguagem Ubíqua em `CONTEXT.md`; desenhar o fluxo de publicação, filtragem por abas superiores/barra lateral, sugestões/votação/aceitação, comentários e perfil em `USER-FLOW.md`.
* **Critérios de aceite:**
  * O fluxo descreve campos obrigatórios e opcionais (metadados de campo: local/habitat, período, comportamento), formatos aceitos e limite de até 10 mídias.
  * Estão definidos: os dois caminhos exclusivos do autor para `NOMEADO` (aceitar sugestão com selo verde ou editar manualmente), votação em `Sugestoes` sem autovoto, ordenação (*"Identificação Aceita"* e *"Mais votada"* no topo, `Comentarios` abaixo), visualização única por usuário e privacidade de `Salvos`.
  * O escopo de armazenamento local de arquivos no MVP e a separação dos itens bônus estão explícitos.

### BS-02 — Configurar ferramentas locais e executor de testes

* **Estado:** A refinar (próximo após BS-01).
* **Objetivo:** Disponibilizar ambiente TypeScript estrito, ORM e executor de testes automatizados localmente.
* **Trabalho:** Configurar `package.json`, TypeScript estrito (`tsconfig.json`), Prisma, executor `node:test`, `.gitignore` e `README.md` com comandos básicos.
* **Critérios de aceite:**
  * Dependências locais declaradas em `package.json` e `package-lock.json`, sem depender de instalações globais.
  * Versão de Node documentada e configuração TypeScript estrita (`strict: true`) ativa.
  * Scripts `test`, `test:watch`, `typecheck` e `check` configurados; `npm run check` executa sem erros.
  * `.gitignore` exclui `node_modules`, arquivos gerados, `.env`, bancos SQLite locais e pasta `uploads/`, preservando `.env.example`, schema e migrations.
  * `README.md` resume instalação, comandos e limitações atuais.

### BS-03 — Criar classes de domínio, mapeamento ORM e testes

* **Estado:** A refinar.
* **Objetivo:** Construir o modelo executável do domínio (*Functional Core* puro, sem I/O) e a camada de persistência/repositórios verificáveis sem servidor HTTP ou frontend.
* **Trabalho:** Implementar entidades e regras puras (`Observador`, `Observacao`, `MidiaObservacao`, `Sugestao`, `VotoSugestao`, `Comentario`, `Denuncia`), interface `RepositorioMidia`, schema Prisma, migrations iniciais e testes unitários/integração.
* **Critérios de aceite:**
  * Núcleo puro valida criação e edição de `Observacao`: exige entre 0 e 10 mídias; exige descrição textual quando houver 0 mídias; exige `especie` se `status == NOMEADO` e proíbe `especie` se `status == DESCONHECIDO`.
  * Regras puras da máquina de identificação validam: apenas o autor pode aceitar uma `Sugestao` (preenchendo `especie`, mudando para `NOMEADO` e marcando `aceita = true`) ou nomear manualmente; bloqueio de novas sugestões/votos após `NOMEADO`; bloqueio de autovoto em `VotoSugestao`; ordenação determinística de sugestões (*Identificação Aceita* fixada no topo, seguida por *upvotes* decrescentes e desempate por criação mais antiga).
  * Regras puras validam também: contabilização de 1 visualização única por `Observador` e ocultação preventiva ao atingir 3 denúncias de observadores distintos.
  * Schema Prisma corresponde aos campos, tipos e relações das entidades; migrations versionadas criam as tabelas iniciais sem reescrever histórico.
  * Testes unitários cobrem todo o *Functional Core* sem *mocks* de banco/HTTP; testes de integração em SQLite temporário verificam repositórios e isolamento de privacidade.
  * Decisões sobre armazenamento de mídia e modelagem multimídia registradas em `docs/decisions/` (ADRs 0001 e 0002).

### BS-04 — Preparar e integrar frontend React e backend Express

* **Estado:** A refinar.
* **Objetivo:** Disponibilizar a aplicação web executável conectando frontend React/Vite ao backend Express e ao armazenamento local de mídias.
* **Trabalho:** Configurar servidor Express, upload multipart com validação de *MIME type* real e limites de tamanho implementando `RepositorioMidia` (disco local), rota de healthcheck e layout base React (barra superior de abas estilo VSCode/YouTube + barra lateral).
* **Critérios de aceite:**
  * React, React DOM, Express e tipos TypeScript declarados como dependências locais; frontend e backend executam localmente.
  * Backend valida *MIME type* real e teto de tamanho por arquivo (`FOTO`/`DESENHO` até 5 MB; `AUDIO` até 10 MB), rejeitando arquivos inválidos ou acima de 10 unidades.
  * Arquivos enviados são servidos estaticamente para renderização de imagens/desenhos e reprodução de áudio no navegador.
  * `.env.example` documenta variáveis sem segredos; `README.md` explica como rodar do zero em clone limpo.
  * `npm run check` continua executando verificação de tipos e testes existentes.

### BS-05 — Cadastrar observadores, autenticar JWT e proteger rotas

* **Estado:** A refinar.
* **Objetivo:** Garantir identidade dos observadores para autoria, votos únicos, visualizações únicas, privacidade de salvos e proteção contra alterações indevidas.
* **Trabalho:** Implementar cadastro (`POST /api/auth/register`), login (`POST /api/auth/login`) com hash de senha e emissão de JWT, middleware de autenticação e restauração de sessão no frontend.
* **Critérios de aceite:**
  * Cadastro valida e-mail/username únicos e senha mínima; login emite JWT válido.
  * Rotas de escrita (`POST`, `PATCH`, `DELETE`) e rotas privadas (`/me/salvos`, `/notificacoes`) rejeitam requisições sem token válido (`401`).
  * O servidor extrai o `observadorId` exclusivamente do token validado, nunca do corpo da requisição.
  * Ao recarregar a página, o frontend verifica a validade do token salvo antes de liberar ações autenticadas; logout limpa a sessão.
  * Testes com dois observadores provam que um não pode editar/excluir o registro do outro nem acessar os salvos privados alheios.

### BS-06 — Publicar e editar observações multimídia/texto (até 10 mídias)

* **Estado:** A refinar.
* **História:** Como observador, quero publicar uma observação com fotos, áudios, desenhos (até 10 arquivos) ou apenas texto, informando metadados de campo e se a espécie é conhecida (`Nomeado`) ou `Desconhecido`, além de poder editar manualmente ou excluir meus próprios registros.
* **Trabalho:** Implementar `POST /api/observacoes`, `PATCH /api/observacoes/:id` (incluindo nomeação manual de `DESCONHECIDO` para `NOMEADO`), `DELETE /api/observacoes/:id` (removendo arquivos físicos via `RepositorioMidia`), formulário React completo e página de detalhe da `Observacao`.
* **Critérios de aceite:**
  * Permite anexar de 0 a 10 mídias classificadas (`FOTO`, `AUDIO`, `DESENHO`), preencher descrição, metadados opcionais (`localHabitat`, `periodo`, `comportamento`) e escolher `DESCONHECIDO` ou `NOMEADO` (exigindo nome da espécie neste caso).
  * Apenas o autor visualiza botões de editar/nomear e excluir; servidor retorna `403` para terceiros.
  * Excluir uma observação exige confirmação na interface e apaga os arquivos associados do disco local.
  * Abrir a `Observacao` contabiliza no máximo 1 visualização por `Observador` autenticado.
  * Testes cobrem criação multimídia, criação somente texto, nomeação manual para `NOMEADO` e exclusão com limpeza de mídia.

### BS-07 — Navegar por abas superiores (Fotos/Áudios/Desenhos/Texto) e filtros laterais

* **Estado:** A refinar.
* **História:** Como observador, quero alternar na barra superior entre o feed geral e as visões dedicadas a `Fotos`, `Áudios`, `Desenhos` e `Texto` (em grade compacta de 30 até 100 itens), combinando com os filtros laterais de status (`Geral`, `Desconhecido`, `Nomeado`) e ordenação (`Mais recentes`, `Mais curtidas`, `Mais vistos`, `Sem sugestões ainda`).
* **Trabalho:** Implementar `GET /api/observacoes` com composição pura de filtros e paginação (`limit=30`, teto `100`), barra superior de abas estilo VSCode/YouTube e barra lateral de status e ordenação.
* **Critérios de aceite:**
  * Uma `Observacao` com 1 foto e 1 áudio aparece tanto na aba `Fotos` quanto na aba `Áudios`, e clicar em qualquer uma abre a mesma `Observacao`.
  * A aba `Texto` lista exclusivamente observações sem arquivos de mídia anexados.
  * As abas de mídia exibem miniaturas/ícones compactos carregando 30 itens por vez, permitindo carregar mais até o máximo de 100 itens.
  * A barra lateral filtra por `Geral`, `Desconhecido` e `Nomeado` e ordena por `Mais recentes`, `Mais curtidas`, `Mais vistos` e `Sem sugestões ainda` (esta última filtrando observações `DESCONHECIDO` com 0 sugestões).
  * Testes automatizados cobrem a composição de filtros, presença em múltiplas abas e limites de paginação.

### BS-08 — Propor sugestões com upvotes, aceitar identificação (selo verde) e comentar

* **Estado:** A refinar.
* **História:** Como observador, quero sugerir espécies e votar (*upvotes*) nas sugestões de observações desconhecidas para destacar a mais votada no topo; como autor, quero clicar em "Aceitar sugestão" para promover automaticamente a observação para `Nomeado` com selo verde, além de poder trocar comentários gerais abaixo.
* **Trabalho:** Implementar endpoints e interface de detalhe da `Observacao` com:
  * Bloco superior de **`Sugestoes`** (formulário de sugestão de espécie, botão de *upvote*, etiqueta **"Mais votada"**, botão **"Aceitar sugestão"** visível apenas para o autor e selo verde **"Identificação Aceita"**);
  * Bloco inferior de **`Comentarios`** gerais e alternância de curtidas em observações e comentários.
* **Critérios de aceite:**
  * Na tela da `Observacao`, todas as `Sugestoes` aparecem agrupadas primeiro, seguidas pelos `Comentarios` abaixo.
  * `Sugestoes` e `VotoSugestao` só são permitidos enquanto a `Observacao` estiver `DESCONHECIDO`; um observador não pode votar na própria sugestão nem duplicar voto.
  * As sugestões são ordenadas por *upvotes* decrescentes (desempate por mais antiga), exibindo o selo **"Mais votada"** na líder ($\ge 1$ voto).
  * Ao autor clicar em **"Aceitar sugestão"**, o sistema muda o status da `Observacao` para `NOMEADO`, preenche `especie` automaticamente com a `especieSugerida`, fixa a sugestão no topo com o selo verde **"Identificação Aceita"** e bloqueia novas sugestões/votos.
  * Observadores autenticados podem curtir/descurtir observações e comentários sem duplicar contagem.
  * Testes de integração validam votação, empate de ordenação, aceitação pelo autor, rejeição de aceitação por terceiros (`403`) e bloqueio pós-nomeação.

### BS-09 — Gerenciar perfil social, observações salvas privadas e notificações

* **Estado:** A refinar.
* **História:** Como observador, quero editar meu nome e foto no meu perfil, navegar pelas abas verticais de `Observações`, `Comentários` e `Salvos` (privados), seguir outros observadores e receber notificações de novas sugestões, sugestão aceita e novos seguidores.
* **Trabalho:** Implementar tela de Perfil com barra vertical (`Observações`, `Comentários`, `Salvos`), edição inline de foto/nome, endpoints de seguir/deixar de seguir (`Seguidores`/`Seguindo`), salvar/remover observação (`ObservacaoSalva`) e popover de notificações no topo.
* **Critérios de aceite:**
  * Qualquer visitante/observador pode ver foto, nome, contadores de `Seguidores`/`Seguindo` e as abas `Observações` e `Comentários` de um perfil.
  * A aba **`Salvos`** só é renderizada e retornada pela API para o próprio dono do perfil autenticado (`403` se outro usuário tentar consultar).
  * Seguir outro observador tem efeito imediato e gera uma notificação (`NOVO_SEGUIDOR`) para o perfil seguido.
  * Publicar uma `Sugestao` gera notificação (`NOVA_SUGESTAO`) para o autor da `Observacao`, e aceitar uma sugestão gera notificação (`SUGESTAO_ACEITA`) para o autor da sugestão (sem autonotificação); comentários comuns não geram notificação.

### BS-10 — Denunciar observações no post e configurar Modo Escuro / Senha

* **Estado:** A refinar.
* **História:** Como observador, quero denunciar observações inadequadas diretamente no post e acessar a área de Configurações do site para alternar o Modo Escuro ou alterar minha senha.
* **Trabalho:** Implementar `POST /api/observacoes/:id/denuncias` com regra de ocultação preventiva ($\ge 3$ denúncias distintas), botão de denúncia no menu da observação, tema escuro persistido no navegador e formulário de troca de senha (`PATCH /api/auth/password`).
* **Critérios de aceite:**
  * Botão discreto de denunciar disponível em cada `Observacao` de terceiros; um observador só pode denunciar o mesmo post uma vez.
  * Ao atingir 3 denúncias de observadores distintos, a `Observacao` é ocultada automaticamente das listagens públicas.
  * A tela de `Configurações` permite alternar entre tema claro e **Modo Escuro** (aplicado em toda a interface) e alterar a senha validando a senha atual.

### BS-11 — Validar experiência de uso e acessibilidade do MVP

* **Estado:** A refinar.
* **Objetivo:** Executar validação ponta a ponta antes do encerramento do projeto e corrigir falhas de fluxo ou interface.
* **Critérios de aceite:**
  * Roteiro completo executado com dados fictícios: criar duas contas, postar observação com foto + áudio (`DESCONHECIDO`), postar observação somente `TEXTO`, enviar `Sugestao`, votar (*upvote*) verificando etiqueta *"Mais votada"*, aceitar sugestão verificando selo verde **"Identificação Aceita"** e transição para `NOMEADO`, testar nomeação manual em outro post, conferir sininho de notificações, testar filtros laterais e abas superiores, salvar post privado, seguir perfil e alternar Modo Escuro.
  * Verificação de navegação por teclado, contraste no Modo Escuro e funcionamento dos players de áudio.

### BS-12 — Configurar lint, GitHub Actions (CI) e verificação em clone limpo

* **Estado:** A refinar.
* **Objetivo:** Garantir reprodutibilidade do repositório GitHub e automação das verificações de qualidade.
* **Critérios de aceite:**
  * Comando `npm run lint` configurado para TypeScript e React.
  * Workflow no GitHub Actions executa `npm ci`, `lint`, `typecheck`, `test` e `build` a cada push/PR.
  * Validação completa executada a partir de um clone limpo seguindo apenas o `README.md`.

### BS-13 a BS-18 — Acréscimos Opcionais / Bônus (Após o MVP)

Itens registrados para evolução futura caso haja tempo após a conclusão de `BS-01` a `BS-12`. Não criar tabelas ou dependências antecipadas para estes itens:

* **BS-13 — Prioridade de exibição por reputação:** Adicionar opção de ordenação no feed calculada no núcleo puro com base nas ajudas prestadas (`sugestões aceitas`, `aves nomeadas`, `comentários/sugestões` e `curtidas recebidas`).
* **BS-14 — Catálogo oficial de espécies + normalização:** Integrar base de espécies de aves para autocompletar o campo de espécie na edição e nas `Sugestoes`, aplicando normalização canônica de nomes.
* **BS-15 — Espectrograma visual automático nos áudios:** Gerar imagem da onda/frequência sonora durante o upload de `AUDIO` para auxiliar na identificação visual do canto.
* **BS-16 — Rascunho automático local (`localStorage`):** Persistir temporariamente os campos do formulário de nova `Observacao` no navegador durante o preenchimento.
* **BS-17 — Bando (grupos temáticos):** Permitir que observadores criem e participem de grupos focados em famílias de aves ou regiões com feed próprio.
* **BS-18 — Busca de registros semelhantes por IA:** Sugerir observações parecidas já cadastradas na plataforma a partir de análise de imagem ou áudio.

## Modelo persistido proposto (Referência para BS-03)

O schema definitivo será versionado em `prisma/schema.prisma`:

| Entidade | Campos persistidos | Responsabilidade |
| :--- | :--- | :--- |
| **`Observador`** | `id`, `nome`, `username`, `email`, `passwordHash`, `avatarUrl?`, `createdAt` | Conta do usuário, autoria e perfil público. |
| **`Seguidor`** | `seguidorId`, `seguidoId`, `createdAt` | Relação imediata de seguimento (`@@id([seguidorId, seguidoId])`). |
| **`Observacao`** | `id`, `observadorId`, `status`, `especie?`, `descricao?`, `localHabitat?`, `periodo?`, `comportamento?`, `oculta`, `createdAt`, `updatedAt` | Registro central (`status`: `DESCONHECIDO` ou `NOMEADO`). |
| **`MidiaObservacao`** | `id`, `observacaoId`, `tipoMidia`, `url`, `ordem` | Até 10 mídias por `Observacao` (`tipoMidia`: `FOTO`, `AUDIO`, `DESENHO`). |
| **`VisualizacaoObservacao`** | `observacaoId`, `observadorId`, `createdAt` | Garante contagem única por usuário (`@@id([observacaoId, observadorId])`). |
| **`Sugestao`** | `id`, `observacaoId`, `observadorId`, `especieSugerida`, `justificativa?`, `aceita`, `createdAt` | Sugestão de espécie exibida no topo; `aceita = true` exibe selo verde. |
| **`VotoSugestao`** | `sugestaoId`, `observadorId`, `createdAt` | Upvote único por observador em uma sugestão (`@@id([sugestaoId, observadorId])`). |
| **`Comentario`** | `id`, `observacaoId`, `observadorId`, `conteudo`, `createdAt` | Comentário geral exibido abaixo das sugestões. |
| **`Curtida`** | `id`, `observadorId`, `observacaoId?`, `comentarioId?`, `createdAt` | Curtida única por alvo (`Observacao` ou `Comentario`). |
| **`ObservacaoSalva`** | `observadorId`, `observacaoId`, `createdAt` | Lista privada de posts salvos (`@@id([observadorId, observacaoId])`). |
| **`Denuncia`** | `observadorId`, `observacaoId`, `motivo`, `createdAt` | Controle de denúncias únicas para ocultação preventiva (`>= 3`). |
| **`Notificacao`** | `id`, `destinatarioId`, `atorId`, `tipo`, `observacaoId?`, `lida`, `createdAt` | Notificações de `NOVA_SUGESTAO`, `SUGESTAO_ACEITA` e `NOVO_SEGUIDOR`. |

## Estrutura de código inicial proposta

```
frontend/                   Aplicação React + Vite
  src/
    features/
      observacoes/          Feed, abas superiores (Fotos/Áudios/Desenhos/Texto), filtros laterais, detalhe e form
      interacoes/           Bloco de Sugestões (upvotes, Mais votada, selo Identificação Aceita), Comentários e curtidas
      perfil/               Perfil público, abas verticais (Observações/Comentários/Salvos) e seguidores
      auth/                 Login, cadastro, sessão JWT e Configurações (Modo Escuro / Senha)
    components/             Layout estilo abas, player de áudio, visualizador de mídia e notificações
src/                        Backend Node.js + Express
  domain/
    observacoes/            Functional Core puro (validações, votação/ordenação de sugestões, transição NOMEADO, denúncias)
  modules/
    observacoes/            Rotas HTTP e controllers de observações, mídias e denúncias
    interacoes/             Sugestões, upvotes, aceitação de identificação, comentários, curtidas e notificações
    perfil/                 Perfil, seguidores e salvos privados
    auth/                   Cadastro, login, troca de senha e middleware JWT
  storage/                  Interface RepositorioMidia e implementação disco local
  db/                       Configuração do Prisma Client
prisma/
  schema.prisma
  migrations/
docs/
  BACKLOG.md
  CONTEXT.md
  USER-FLOW.md
  decisions/                ADRs curtos (0001-midia-local.md, 0002-observacao-multimidia.md)
```

## Definição de concluído (Individual)

Cada item só é marcado como `Concluído` quando:

1. Todos os critérios de aceite foram atendidos e testados na interface/API.
2. O próprio autor realizou auto-revisão do diff (`git diff`) conferindo aderência ao `CONTEXT.md` e isolamento do *Functional Core*.
3. As verificações automatizadas (`npm run check`: `typecheck` + `test`) passam integralmente.
4. Regras de negócio (validação multimídia/texto, votação sem autovoto e ranqueamento de sugestões, aceitação com selo verde vs. nomeação manual, visualização única, privacidade de salvos, ocultação por 3 denúncias) possuem testes dedicados.
5. Mudanças de banco incluem migration versionada e a documentação afetada foi atualizada.

## Próximo passo sugerido

Encerrar **BS-01** com `CONTEXT.md` e `docs/BACKLOG.md` salvos no repositório (e opcionalmente `docs/USER-FLOW.md`); em seguida iniciar **BS-02** configurando o ambiente local TypeScript estrito, Prisma e `node:test`, avançando para a modelagem do *Functional Core* e testes unitários em **BS-03**.
