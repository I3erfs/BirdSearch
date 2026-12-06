# CONTEXT.md — Contexto do Domínio e Regras de Arquitetura (BirdSearch)

> **Propósito:** Este documento estabelece a **Linguagem Ubíqua**, as regras de negócio invioláveis e as fronteiras arquiteturais da plataforma colaborativa de registro e identificação de aves **BirdSearch**. Todo código, teste, schema de banco, endpoint HTTP e prompt enviado a assistentes de IA deve seguir estritamente estas definições.

## 1. Linguagem Ubíqua (Vocabulário Oficial)

Para evitar ambiguidade entre domínio, banco de dados, API e interface, utilize **apenas** os termos oficiais abaixo. Sinônimos proibidos não devem aparecer em nomes de classes, funções, tabelas ou rotas.

| Termo Oficial | Definição no Domínio | Sinônimos Proibidos (NÃO USAR) |
| :--- | :--- | :--- |
| **`Observacao`** | O registro principal de uma ave feita por um `Observador`, podendo conter até 10 mídias ou apenas relato textual, além de metadados de campo e status de identificação. | *Avistamento*, *Post*, *Postagem*, *Publicação*, *Ocorrência* |
| **`Observador`** | Usuário autenticado que cria uma `Observacao`, publica sugestões/comentários, curte, salva ou segue outros perfis. | *User*, *Cliente*, *Autor*, *Membro* |
| **`Especie`** | Nome popular (e/ou científico) atribuído pelo autor a uma `Observacao` quando seu status é `NOMEADO`. | *Pássaro*, *Tipo*, *Categoria*, *Tag* |
| **`StatusIdentificacao`** | Estado atual da identificação da `Observacao`: `DESCONHECIDO` ou `NOMEADO`. | *Conhecida*, *Resolvido*, *Aberto*, *Flag* |
| **`Midia`** | Evidência anexada à `Observacao` (até 10 por registro). Possui um `TipoMidia`: `FOTO`, `AUDIO` ou `DESENHO`. Registros sem arquivo pertencem à visão `TEXTO`. | *Arquivo*, *Anexo*, *Upload* |
| **`Sugestao`** | Contribuição estruturada proposta por um `Observador` em uma `Observacao` `DESCONHECIDO` indicando qual espécie a ave pode ser. Exibida no topo da seção de interações. | *Palpite*, *Resposta*, *Chute* |
| **`Comentario`** | Discussão geral, elogio ou dúvida em uma `Observacao`, exibida abaixo da lista de `Sugestoes`. | *Mensagem*, *Nota*, *Feedback* |
| **`ObservacaoSalva`** | Referência privada marcada por um `Observador` para consultar uma `Observacao` posteriormente em seu perfil. | *Favorito*, *Bookmark*, *Like* |
| **`Denuncia`** | Sinalização comunitária feita diretamente em uma `Observacao` por conteúdo impróprio ou fora do tema. | *Report*, *Flag*, *Ban* |

## 2. Regras de Negócio e Máquina de Estados (Functional Core)

### Ciclo de Vida da `Observacao`

```
[Nova Observacao sem Espécie] ──► ( DESCONHECIDO )
                                        │
                                        │ [Apenas o Observador autor edita
                                        │  e preenche o nome da Especie]
                                        ▼
[Nova Observacao com Espécie] ───► ( NOMEADO )
```

### Invariantes do Domínio (Núcleo Puro — Zero I/O)

1. **Coerência de Status e Espécie:**
   * Se `status == NOMEADO`, o campo `especie` **não pode** ser nulo ou vazio.
   * Se `status == DESCONHECIDO`, o campo `especie` **deve** permanecer vazio até que o autor altere o registro.
2. **Exclusividade de Autoria para Nomear:**
   * Somente o `Observador` criador da `Observacao` pode editar seus dados, alterar seu status entre `DESCONHECIDO` e `NOMEADO` ou excluir o registro. Sugestões da comunidade não alteram o status automaticamente.
3. **Composição de Conteúdo e Limite de Mídias:**
   * Uma `Observacao` aceita de **0 a 10 mídias** (`FOTO`, `AUDIO`, `DESENHO`).
   * Caso possua `0` mídias, a descrição textual torna-se obrigatória e o registro aparece na aba superior **`Texto`**.
   * Caso possua múltiplas mídias de tipos diferentes (ex.: 1 `FOTO` e 1 `AUDIO`), a `Observacao` aparece em **ambas** as abas correspondentes (`Fotos` e `Áudios`), mas ambas abrem a mesma página/detalhe da `Observacao`.
4. **Metadados de Campo Opcionais:**
   * `localHabitat` (texto livre), `periodo` (`MANHA`, `TARDE`, `NOITE`) e `comportamento` (`CANTANDO`, `EM_VOO`, `ALIMENTANDO_SE`, `POUSADO`, `OUTRO`).
5. **Visualização Única (`Mais vistos`):**
   * Cada `Observador` autenticado contabiliza no máximo **1 visualização** por `Observacao`, impedindo inflação artificial ao recarregar a página.
6. **Separação de Interações e Notificações:**
   * Dentro de uma `Observacao`, as `Sugestoes` são listadas primeiro (no topo) e os `Comentarios` logo abaixo; ambos aceitam curtidas.
   * Notificações internas são geradas **exclusivamente** em dois eventos: (a) quando outro `Observador` publica uma `Sugestao` em uma `Observacao` sua; (b) quando você ganha um novo seguidor.
7. **Moderação Preventiva (`Denuncia`):**
   * Um `Observador` pode registrar no máximo 1 `Denuncia` por `Observacao` (e não pode denunciar a própria). Ao atingir o limiar configurado (ex.: $\ge 3$ denúncias de observadores distintos), a `Observacao` recebe status de ocultação preventiva (`oculta = true`) e sai das listagens públicas.
8. **Privacidade de `Salvos` e Seguimento:**
   * Seguir outro `Observador` é imediato (perfis públicos).
   * A aba **`Salvos`** no perfil é estritamente privada: o servidor retorna a lista de `ObservacaoSalva` apenas quando o `observadorId` autenticado coincide com o perfil consultado.

## 3. Arquitetura: Monólito Modular (*Functional Core / Imperative Shell*)

* **Functional Core (`src/domain/`):** Funções puras e determinísticas para validação de `Observacao` (limites de mídia, obrigatoriedade de texto ou espécie), composição de filtros (barra lateral `Geral / Desconhecido / Nomeado` + abas superiores `Fotos / Áudios / Desenhos / Texto` + ordenações `Mais recentes / Curtidas / Mais vistos / Sem sugestões`), cálculo de ocultação por denúncias e regras de autorização. **Proibido** importar Prisma, Express, `fs` ou relógio do sistema diretamente.
* **Imperative Shell (`src/modules/` e `src/storage/`):** Rotas HTTP Express, validação de *MIME type* real e tamanho dos arquivos enviados, persistência via Prisma e armazenamento desacoplado atrás da interface `RepositorioMidia` (disco local no MVP, preparado para Object Storage no futuro).

## 4. Convenções de Engenharia

* **Desenvolvimento Individual Incremental:** Entregar uma fatia vertical por vez (`WIP = 1`), evoluindo domínio, testes unitários/integração e interface juntos.
* **Diretriz para IA:** Fornecer este `CONTEXT.md` e os testes do domínio antes de solicitar qualquer geração de código.
