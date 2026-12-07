# Fluxos de Uso e Regras de Experiência — BirdSearch

Este documento descreve a jornada dos usuários no **BirdSearch**, as transições de estado das observações e exemplos concretos de interação para orientar o desenvolvimento guiado por testes (TDD) e a interface web.

---

## 1. Perfis de Acesso e Isolamento Multi-Tenant

Toda operação no BirdSearch ocorre dentro de um **Tenant** (comunidade, projeto de monitoramento ou grupo regional), garantindo isolamento de dados entre grupos distintos:

- **Observador (Autor):** publica registros de aves (foto/áudio, local, data e notas), recebe sugestões e decide qual identificação aceitar ou nomear manualmente.
- **Colaborador (Comunidade):** visualiza o feed do tenant, filtra registros `DESCONHECIDO`, propõe identificações e vota (`Upvote`) nas melhores sugestões.
- **Moderador:** revisa registros e sugestões ocultados automaticamente por atingir o limite de denúncias.

---

## 2. Máquina de Estados da Observação

Cada observação possui dois eixos independentes de estado: **Identificação** e **Visibilidade/Moderação**.

### 2.1 Estado de Identificação
1. **`DESCONHECIDO` (Estado Inicial):** criado quando o autor publica um avistamento sem espécie confirmada, solicitando ajuda da comunidade.
2. **`NOMEADO`:** alcançado quando:
   - O **autor da observação** aceita uma das sugestões propostas pela comunidade (`ACEITA`); ou
   - O **autor da observação** informa manualmente o nome da espécie (inclusive no momento da criação, caso já saiba qual é).
3. **Reversão (`NOMEADO` $\rightarrow$ `DESCONHECIDO`):** permitida exclusivamente ao autor caso ele revogue a identificação aceita para reabrir a discussão.

> **Regra de Consenso:** Os `Upvotes` da comunidade ordenam as sugestões por relevância e sinalizam consenso, mas **nunca** alteram o status para `NOMEADO` sozinhos — a palavra final pertence ao autor do registro.

### 2.2 Estado de Moderação
1. **`ATIVO`:** visível normalmente no feed e nas buscas do tenant.
2. **`OCULTO_POR_DENUNCIA`:** transição automática assim que o item atinge o limiar configurado de denúncias únicas (padrão: **3 denúncias** de usuários distintos). O item sai do feed público e aguarda revisão.
3. **`REMOVIDO`:** decisão final do moderador confirmando violação, ou restauração para `ATIVO` caso a denúncia seja improcedente.

---

## 3. Fluxos Principais (Passo a Passo)

### Fluxo A — Publicar uma Ave Não Identificada
1. Usuário autenticado acessa **Nova Observação**.
2. Anexa ao menos uma mídia (foto `.jpg/.png/.webp` ou vocalização `.mp3/.wav/.ogg`), informa data, local/habitat e observações comportamentais.
3. Deixa a opção *"Ainda não sei a espécie"* marcada (status inicial = `DESCONHECIDO`).
4. O sistema valida os dados, salva a observação no tenant atual e exibe o registro no topo do feed com selo **Desconhecido**.

### Fluxo B — Sugerir Espécie e Votar por Consenso
1. Outro usuário do mesmo tenant abre uma observação `DESCONHECIDO`.
2. Preenche uma **Sugestão de Identificação** com nome científico (ex.: *Turdus rufiventris*), nome popular (ex.: *Sabiá-laranjeira*) e justificativa visual/sonora.
3. Outros membros da comunidade avaliam as sugestões existentes e clicam em **Upvote** (limite de 1 voto por usuário em cada sugestão; o autor da sugestão não vota na própria proposta).
4. O sistema gera uma **Notificação** para o autor da observação informando a nova sugestão recebida.

### Fluxo C — Aceitar Identificação (Fechamento do Ciclo)
1. O autor da observação recebe a notificação e abre seu registro.
2. Analisa a sugestão com mais `Upvotes` e clica em **Aceitar Identificação**.
3. O sistema:
   - Marca a sugestão escolhida como `ACEITA`;
   - Altera o status da observação de `DESCONHECIDO` para `NOMEADO`;
   - Registra a espécie oficial na ficha da observação;
   - Notifica o autor da sugestão que sua identificação foi aceita.

### Fluxo D — Denúncia e Ocultação Automática
1. Um usuário identifica conteúdo impróprio, spam ou registro fora de escopo e clica em **Denunciar** informando o motivo.
2. O sistema registra a denúncia (bloqueando denúncias duplicadas do mesmo usuário no mesmo alvo).
3. Ao atingir a **3ª denúncia distinta**, o domínio altera automaticamente a visibilidade para `OCULTO_POR_DENUNCIA` e notifica a moderação.