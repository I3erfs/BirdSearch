# CONTEXT.md — Contexto do Domínio e Regras de Arquitetura (BirdSearch)

> **Propósito:** Este documento estabelece a **Linguagem Ubíqua**, as regras de negócio invioláveis e as fronteiras arquiteturais da plataforma colaborativa de registro e identificação de aves **BirdSearch**. Todo código, teste, schema de banco, endpoint HTTP e prompt enviado a assistentes de IA deve seguir estritamente estas definições.

## 1. Linguagem Ubíqua (Vocabulário Oficial)

Para evitar ambiguidade entre domínio, banco de dados, API e interface, utilize **apenas** os termos oficiais abaixo. Sinônimos proibidos não devem aparecer em nomes de classes, funções, tabelas ou rotas.

| Termo Oficial | Definição no Domínio | Sinônimos Proibidos (NÃO USAR) |
| :--- | :--- | :--- |
| **`Observacao`** | O registro principal de uma ave feita por um `Observador`, podendo conter até 10 mídias ou apenas relato textual, além de metadados de campo e status de identificação. | *Avistamento*, *Post*, *Postagem*, *Publicação*, *Ocorrência* |
| **`Observador`** | Usuário autenticado que cria uma `Observacao`, publica sugestões/comentários, vota, curte, salva ou segue outros perfis. | *User*, *Cliente*, *Autor*, *Membro* |
| **`Especie`** | Nome popular (e/ou científico) atribuído a uma `Observacao` quando seu status é `NOMEADO`. | *Pássaro*, *Tipo*, *Categoria*, *Tag* |
| **`StatusIdentificacao`** | Estado atual da identificação da `Observacao`: `DESCONHECIDO` ou `NOMEADO`. | *Conhecida*, *Resolvido*, *Aberto*, *Flag* |
| **`Midia`** | Evidência anexada à `Observacao` (até 10 por registro). Possui um `TipoMidia`: `FOTO`, `AUDIO` ou `DESENHO`. Registros sem arquivo pertencem à visão `TEXTO`. | *Arquivo*, *Anexo*, *Upload* |
| **`Sugestao`** | Contribuição estruturada proposta por um `Observador` em uma `Observacao` `DESCONHECIDO` indicando qual espécie a ave pode ser. Recebe *upvotes* da comunidade e pode ser aceita pelo autor. | *Palpite*, *Resposta*, *Chute* |
| **`VotoSugestao`** | Voto positivo (*upvote*) de um `Observador` em uma `Sugestao` para ranqueá-la no topo da seção de sugestões. | *LikeSugestao*, *Joinha* |
| **`Comentario`** | Discussão geral, elogio ou dúvida em uma `Observacao`, exibida abaixo da lista de `Sugestoes`. | *Mensagem*, *Nota*, *Feedback* |
| **`ObservacaoSalva`** | Referência privada marcada por um `Observador` para consultar uma `Observacao` posteriormente em seu perfil. | *Favorito*, *Bookmark* |
| **`Denuncia`** | Sinalização comunitária feita diretamente em uma `Observacao` por conteúdo impróprio ou fora do tema. | *Report*, *Flag*, *Ban* |

## 2. Regras de Negócio e Máquina de Estados (Functional Core)

### Ciclo de Vida da `Observacao`

```
[Nova Observacao sem Espécie] ──► ( DESCONHECIDO )
                                        │
                 ┌──────────────────────┴──────────────────────┐
                 │ [Caminho 1: Autor clica em                  │ [Caminho 2: Autor edita
                 │  "Aceitar sugestão" da comunidade]          │  manualmente e digita Especie]
                 ▼                                             ▼
      ( NOMEADO + Selo Verde )                            ( NOMEADO )
```

### Invariantes do Domínio (Núcleo Puro — Zero I/O)

1. **Coerência de Status e Espécie:**
   * Se `status == NOMEADO`, o campo `especie` **não pode** ser nulo ou vazio.
   * Se `status == DESCONHECIDO`, o campo `especie` **deve** permanecer vazio.
2. **Dois Caminhos Exclusivos do Autor para `NOMEADO` (`AuthZ`):**
   * Somente o `Observador` criador da `Observacao` pode alterar seu status.
   * **Caminho 1 — Aceitar Sugestão:** O autor clica em *"Aceitar sugestão"* em uma `Sugestao` existente. O sistema altera `status` para `NOMEADO`, preenche `especie` com a `especieSugerida`, marca a sugestão com o selo verde **"Identificação Aceita"** (`aceita = true`) e registra o crédito de ajuda para o autor da sugestão.
   * **Caminho 2 — Nomeação Manual:** O autor edita diretamente a `Observacao`, altera `status` para `NOMEADO` e preenche `especie` manualmente (nenhuma sugestão recebe o selo de aceita).
   * Uma vez em `NOMEADO`, o envio de novas `Sugestoes` e a votação em sugestões existentes ficam **bloqueados**, permanecendo apenas os `Comentarios` gerais abertos.
3. **Votação (`Upvotes`) e Ordenação de `Sugestoes`:**
   * Enquanto a `Observacao` estiver `DESCONHECIDO`, cada `Observador` autenticado pode registrar no máximo 1 `VotoSugestao` (*upvote*) por `Sugestao` (com alternância/remoção permitida).
   * **Bloqueio de Autovoto:** O autor da `Sugestao` não pode votar na própria sugestão.
   * **Ordenação Determinística no Topo:** As `Sugestoes` sempre aparecem acima dos `Comentarios`. Se houver uma `Sugestao` aceita, ela fica fixada no topo absoluto com o selo **"Identificação Aceita"**. As demais sugestões são ordenadas por total de *upvotes* decrescente (desempate por `createdAt` ascendente — mais antiga primeiro), e a líder recebe a etiqueta **"Mais votada"** (quando possuir $\ge 1$ voto).
4. **Composição de Conteúdo e Limite de Mídias:**
   * Uma `Observacao` aceita de **0 a 10 mídias** (`FOTO`, `AUDIO`, `DESENHO`).
   * Caso possua `0` mídias, a descrição textual torna-se obrigatória e o registro aparece na aba superior **`Texto`**.
   * Caso possua múltiplas mídias de tipos diferentes (ex.: 1 `FOTO` e 1 `AUDIO`), a `Observacao` aparece em **ambas** as abas correspondentes (`Fotos` e `Áudios`), mas ambas abrem o mesmo detalhe da `Observacao`.
5. **Metadados de Campo Opcionais:**
   * `localHabitat` (texto livre), `periodo` (`MANHA`, `TARDE`, `NOITE`) e `comportamento` (`CANTANDO`, `EM_VOO`, `ALIMENTANDO_SE`, `POUSADO`, `OUTRO`).
6. **Visualização Única (`Mais vistos`):**
   * Cada `Observador` autenticado contabiliza no máximo **1 visualização** por `Observacao`, impedindo inflação artificial ao recarregar a página.
7. **Notificações Internas Seletivas:**
   * Notificações internas (sininho no topo) são geradas **exclusivamente** em três eventos:
     1. Quando outro `Observador` publica uma `Sugestao` em uma `Observacao` sua (`NOVA_SUGESTAO`);
     2. Quando o autor de uma `Observacao` aceita uma `Sugestao` sua (`SUGESTAO_ACEITA`);
     3. Quando você ganha um novo seguidor (`NOVO_SEGUIDOR`).
   * Comentários gerais e curtidas não geram notificações.
8. **Moderação Preventiva (`Denuncia`):**
   * Um `Observador` pode registrar no máximo 1 `Denuncia` por `Observacao` (e não pode denunciar a própria). Ao atingir o limiar configurado ($\ge 3$ denúncias de observadores distintos), a `Observacao` recebe ocultação preventiva (`oculta = true`) e sai das listagens públicas.
9. **Privacidade de `Salvos` e Seguimento:**
   * Seguir outro `Observador` é imediato (perfis públicos).
   * A aba **`Salvos`** no perfil é estritamente privada: o servidor retorna a lista de `ObservacaoSalva` apenas quando o `observadorId` autenticado coincide com o perfil consultado.

## 3. Navegação, Filtros e Paginação

* **Barra Lateral (Filtro de Identificação):** `Geral`, `Desconhecido`, `Nomeado`.
* **Abas Superiores (Visões por Formato — estilo VSCode/YouTube):** `Fotos`, `Áudios`, `Desenhos`, `Texto` e `Perfil`.
* **Ordenações Combináveis:** `Mais recentes`, `Mais curtidas`, `Mais vistos` e `Sem sugestões ainda` (filtra registros `DESCONHECIDO` com zero `Sugestoes`).
* **Paginação Compacta nas Grades de Mídia:** Exibição em grade compacta carregando lotes de **30 itens por página até o limite de 100 itens** por consulta.
* **Perfil e Configurações:**
  * **Perfil:** Exibe foto, nome, contadores de seguidores/seguindo e barra vertical com `Observacoes`, `Comentarios` e `Salvos` (privado). Edição de foto e nome ocorre diretamente na área de perfil.
  * **Configurações do Site:** Alternância de **Modo Escuro** (tema) e **Alteração de Senha**.

## 4. Arquitetura: Monólito Modular (*Functional Core / Imperative Shell*)

* **Functional Core (`src/domain/`):** Funções puras e determinísticas para validação de `Observacao` (limites de mídia, obrigatoriedade de texto ou espécie), votação/ordenação de `Sugestoes`, transições para `NOMEADO` (aceitação de sugestão vs. edição manual), composição de filtros, cálculo de ocultação por denúncias e decisão de notificações. **Proibido** importar Prisma, Express, `fs` ou relógio do sistema diretamente.
* **Imperative Shell (`src/modules/` e `src/storage/`):** Rotas HTTP Express, validação de *MIME type* real e tamanho dos arquivos enviados, persistência via Prisma e armazenamento desacoplado atrás da interface `RepositorioMidia` (disco local no MVP, preparado para Object Storage no futuro).

## 5. Escopo Bônus / Futuro (YAGNI — Não Implementar no Núcleo Inicial)

* Priorização no feed por reputação (`sugestões aceitas`, `aves nomeadas`, `comentários/sugestões` e `curtidas recebidas`).
* Catálogo oficial de espécies com busca integrada e normalização canônica de nomes.
* Busca por registros semelhantes dentro da plataforma usando IA (imagem e áudio).
* Espectrograma visual automático para arquivos de áudio.
* **Bando** (grupos temáticos de observadores).
* Rascunho automático local (`localStorage`) durante o preenchimento de nova `Observacao`.

## 6. Convenções de Engenharia

* **Desenvolvimento Individual Incremental:** Entregar uma fatia vertical por vez (`WIP = 1`), evoluindo domínio, testes unitários/integração e interface juntos.
* **Diretriz para IA:** Fornecer este `CONTEXT.md` e os testes do domínio antes de solicitar qualquer geração de código.