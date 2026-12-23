# Tríade

App web pessoal de treino: treino do dia, passos, cardio e calorias, registro de séries e check-in semanal
avaliado pelo Muse. Instala na tela inicial do Android, funciona offline e não tem dependências nem build.

```text
Samsung Health → Health Connect → HC Webhook → Edge Function ─┐
                                                              ├→ Supabase ⇄ Tríade
Muse: lê o check-in pendente e grava avaliação + metas ───────┘
```

## Rodar e testar

```powershell
npm run dev
```

Abre em http://localhost:4173. Os testes rodam com `npm test`.

## Seu treino

A planilha é de um programa pago, então fica em `treino.json`, fora do git. Guarde uma cópia do arquivo.

- No computador, o app lê `treino.json` ao abrir. Editou o arquivo, recarregue a página.
- No celular, o treino chega pela sincronização com o Supabase, ou restaurando um backup em Ajustes.
- `week` diz qual treino cai em cada dia (`null` é descanso). O app troca sozinho à meia-noite.
- `reps` tem uma faixa por série. `pair` liga os dois exercícios de um bi-set.
- O formato completo está em `tests/fixture.mjs`, com um treino inventado.

## Onde fica cada coisa

| Caminho | Papel |
|---|---|
| `treino.json` | Seu treino de força da semana. Fora do git |
| `src/training.js` | Confere e carrega `treino.json` |
| `src/plan.js` | Metas do dia, calorias, vencimento do check-in e resumo da semana enviado ao Muse |
| `src/muse.js` | Instruções que se cola no Muse (também em Ajustes > Muse > Copiar instruções) |
| `src/hc.js` | Tipo de exercício do Health Connect → força, cardio ou foco |
| `src/store.js`, `src/cloud.js` | Dados no aparelho, backup e sincronização |
| `src/views/` | Telas |
| `supabase/migrations/` | Tabelas `triade_*`, RLS e funções do Muse |
| `supabase/functions/triade-ingest/` | Recebe o envio do HC Webhook |

## Visual

Referência: [Crypto home page collection](https://dribbble.com/shots/26847894-Crypto-home-page-collection), da Emote Agency. Só a linguagem; os desenhos são próprios.

- Cores, espaços e componentes: variáveis no topo de `styles.css`, com claro e escuro no mesmo lugar.
- `src/art.js` desenha tudo sem fonte nem imagem externa: `title`/`display` (letreiro), `wave` e `tally` (uma listra por série, altura pela faixa de repetições), a anilha e os ícones.
- Rosa e gradiente são fundo, nunca texto. O gradiente grande só aparece com o treino completo.
- Blocos e botões são retos; opções e etiquetas são pílulas.
- Letra nova no letreiro entra em `LETTERS`. Sem ela, o título sai na fonte do sistema.

## Banco

Projeto compartilhado "Person DataBase" (`scmqntgxetacfnyqgwbr`). Tudo do Tríade começa com `public.triade_`;
nada fora disso deve ser tocado. As três migrations desta pasta já estão aplicadas.

| Objeto | Quem grava | Quem lê |
|---|---|---|
| `triade_entries`: treinos, check-ins, ajustes | App, com login | App |
| `triade_records`: Health Connect | Edge Function | App |
| `triade_assessments`: avaliação e metas | `triade_muse_assess()` | App |

## Contrato do Muse

- `triade_muse_context()` devolve o check-in mais recente ainda não avaliado, com perfil e histórico.
- `triade_muse_assess(...)` grava a avaliação e as metas da semana: passos, calorias e cardio por dia.
- O treino de força é fixo. O Muse o recebe em `week.training` e só pode sugerir mudanças por texto.
- As metas são validadas no banco (`triade_plan_errors`): 1.200 a 5.000 kcal, 2.000 a 25.000 passos, até 120 min de
  cardio em cada um dos 7 dias e nenhuma outra chave. Fora disso, a gravação é recusada com o motivo.
- Editar um check-in já avaliado o devolve à fila.
- As funções só aceitam credencial de servidor. A chave publishable e o login do app não as executam.
- Sem avaliação, o app usa as metas iniciais de `src/plan.js` (`STARTER`).

## Colocar no ar

Todo push na `main` roda os testes. Com o repositório público e Settings > Pages > Source em **GitHub Actions**, o
mesmo push publica o app; a planilha não vai junto.

1. Em Authentication, criar seu usuário e copiar o UID.
2. No Tríade do computador, em Ajustes, preencher o perfil e entrar com a URL do projeto, a chave **publishable**,
   e-mail e senha. Isso envia o treino. Depois, entrar igual no celular.
3. Colar as instruções no Muse (Ajustes > Muse).
4. Para o Samsung Health: publicar a função `triade-ingest` com `verify_jwt = false` e cadastrar os secrets
   `TRIADE_INGEST_KEY` (texto aleatório longo) e `TRIADE_USER_ID` (o UID). `TRIADE_TIMEZONE` é opcional.
5. No celular, em Samsung Health > Configurações > Health Connect, permitir a gravação dos dados.
6. No HC Webhook, criar um webhook:
   - URL: `https://scmqntgxetacfnyqgwbr.supabase.co/functions/v1/triade-ingest`
   - Cabeçalho: `x-api-key` com o valor de `TRIADE_INGEST_KEY`
   - Tipos: passos, calorias totais, sono, exercício, peso e, se houver, mindfulness
   - Intervalo: 60 minutos
   - Passos e calorias em resolução **diária**. Trocar a resolução depois conta em dobro os dias já enviados.
7. Tirar o HC Webhook da otimização de bateria. Ele só busca as últimas 48 h: parado mais que isso, faltam dados.

## Privacidade

Dados de saúde ficam no celular e no Supabase, e o Muse (Meta) lê os check-ins e o
perfil. Chaves secretas ficam só nos secrets da função. Arquivos `triade-backup-*.json` são ignorados pelo Git.

## Limites conhecidos

- O treino segue o dia da semana. Perder um dia não empurra os seguintes.
- O app não envia notificações: um site precisa de um servidor de push para isso. O lembrete do check-in vem do Muse.
- Ao criar ou remover arquivos em `src/`, atualize a lista `FILES` em `sw.js`.
