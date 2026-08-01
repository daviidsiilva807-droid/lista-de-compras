# Listas de Compras

App de lista de compras que se instala na tela inicial do celular e abre em tela cheia, como um app
nativo. Login com e-mail e senha, dados na nuvem.

**A pergunta que o app responde é uma só: "ainda dá pra pegar?"** Você diz quanto tem disponível,
e cada produto adicionado vai descontando desse valor — R$ 340,00 menos o café a R$ 14,12 são
R$ 325,88 restantes, na hora, no painel verde do topo.

**A segunda coisa que ele faz é lembrar dos preços.** Ao concluir uma compra, o preço de cada item
marcado é guardado. Na próxima, ao adicionar o mesmo produto, o app diz se ele subiu ou desceu e de
quanto foi a diferença.

**Cada conta é uma ilha.** Listas, itens, produtos e histórico pertencem a um único usuário e mais
ninguém enxerga.

**React + Vite + Tailwind · Supabase (Postgres + Auth + RLS) · PWA · pt-BR**

---

## Colocar no ar em 4 passos

### 1. Instalar

```bash
npm install
```

### 2. Criar as tabelas no Supabase

No **SQL Editor** do seu projeto, rode os arquivos da pasta [`supabase/`](supabase/) **nesta ordem**:

| Arquivo | O que faz |
|---|---|
| [`01_schema.sql`](supabase/01_schema.sql) | Tabelas e índices |
| [`02_functions.sql`](supabase/02_functions.sql) | Cadastro, totais e as RPCs de item/conclusão |
| [`03_rls.sql`](supabase/03_rls.sql) | **Row Level Security — não pule este** |

Em seguida, **Authentication → Sign In / Providers → Email** e desligue **Confirm email**.

Isso **não é opcional na prática**. Com a confirmação ligada, o Supabase tenta enviar um e-mail a
cada cadastro, e o serviço embutido do plano grátis só entrega para endereços autorizados no projeto
e permite pouquíssimos envios por hora. O resultado são dois erros que parecem outra coisa:

- `Email address "..." is invalid` — num endereço perfeitamente válido;
- `email rate limit exceeded` — já na segunda tentativa.

### 3. Conectar

Copie `.env.example` para `.env.local` e preencha com a **Project URL** e a **chave pública**, as
duas em **Settings → API Keys**.

Projetos novos mostram **Publishable key** (`sb_publishable_…`); os antigos, **anon public**
(`eyJhbGciOi…`). As duas funcionam igual aqui. **Nunca** use a chave *secret* / *service_role*: ela
ignora o RLS.

```bash
npm run dev
```

Se o `.env.local` estiver faltando, o app abre numa tela explicando o que fazer em vez de quebrar.

### 4. Publicar na Vercel

```bash
npx vercel
```

Cadastre as duas variáveis de ambiente no painel (Settings → Environment Variables) e refaça o
deploy. HTTPS vem automático — e HTTPS é requisito para o PWA instalar.

---

## Banco compartilhado com o Controle Financeiro

Este app usa **o mesmo projeto Supabase** do app de Controle Financeiro: mesma conta de login, mesma
tabela `profiles`. Por isso:

- as tabelas daqui levam o prefixo **`shop_`**, e nenhuma delas colide com as de lá;
- `02_functions.sql` **não sobrescreve** `handle_new_user()` se ela já existir — a versão do outro
  app pode fazer mais coisas, e substituí-la em silêncio quebraria o cadastro lá;
- o cliente Supabase usa `storageKey: 'compras.auth'`, senão os dois apps brigariam pela mesma
  entrada do localStorage ao serem abertos no mesmo navegador.

Se você preferir um projeto Supabase separado, é só apontar o `.env.local` para ele e rodar os três
arquivos SQL — eles criam `profiles` e o gatilho de cadastro sozinhos.

---

## Instalar na tela inicial

**Android (Chrome):** o app mostra o botão “Instalar” sozinho.

**iPhone (Safari):** o Safari não oferece banner de instalação — é preciso tocar em
**Compartilhar → “Adicionar à Tela de Início”**. O app detecta o iPhone e mostra essa instrução.

---

## O que o app faz

- **Painel de orçamento** — valor disponível, quanto a lista já consumiu e, em destaque, o que
  **resta**. Barra de progresso que fica âmbar em 80% e vermelha ao estourar.
- **Lista de compras** — itens separados entre *para pegar* e *no carrinho*, com quantidade,
  unidade, preço unitário e o total de cada linha mostrado como desconto (`− R$ 14,12`).
- **Histórico de preços** — ao concluir a compra, o preço pago vira histórico. Na compra seguinte,
  cada item mostra `↑ +9,3%` ou `↓ −4,1%` comparado à última vez, com o valor exato da diferença.
- **Catálogo de produtos** — construído sozinho conforme você compra. Cada produto guarda menor,
  maior e preço médio, mais a lista de todas as compras.
- **Repetir compra** — cria uma lista nova com os mesmos produtos, já com o preço mais recente.
- **Teclado numérico** em todo campo de valor e quantidade.
- Tema claro e escuro, e sincronização em tempo real entre os seus aparelhos.

---

## Decisões que valem saber

**Dinheiro é sempre centavo inteiro (`bigint`), nunca decimal.** Em JavaScript `0.1 + 0.2` dá
`0.30000000000000004`; numa lista de 40 itens isso vira erro de centavos no total — justamente o
número que a pessoa está conferindo na fila do caixa. Ver [`src/lib/money.js`](src/lib/money.js).

**Quantidade é milésimo inteiro, pelo mesmo motivo.** "1,5 kg" é `1500`. E o arredondamento do total
do item é *meio para cima* (`(q × p + 500) / 1000`): truncar faria 1,5 kg a R$ 3,33 dar R$ 4,99 em
vez de R$ 5,00, e a lista fecharia alguns centavos abaixo do cupom fiscal. A mesma conta existe em
JS e em SQL, de propósito — os dois lados precisam chegar ao mesmo centavo.

**O preço de referência é CONGELADO no item, não lido do produto.** Esta é a decisão central do app.
`shop_items.reference_price_cents` guarda o preço da compra anterior no instante em que o item entra
na lista. Se a comparação fosse feita ao vivo contra `shop_products.last_price_cents`, ela se
autodestruiria: ao concluir a compra esse campo avança para o preço de hoje, e todos os itens
passariam a exibir "sem variação" — apagando exatamente a informação que a pessoa quer rever depois.

**"Primeira compra" e "mesmo preço" são respostas diferentes.** `compararPreco()` devolve `null`
quando não há referência, em vez de 0%. Tratar as duas como zero faria o app afirmar algo que ele
não sabe. E variação abaixo de 2 centavos conta como *igual*: oscilação de arredondamento de balança
não é notícia, e sinalizá-la como alta treinaria a pessoa a ignorar o indicador.

**Item não marcado não entra no histórico.** Só o que foi de fato para o carrinho vira preço pago.
Gravar um item planejado e não comprado envenenaria a comparação seguinte com um valor que ninguém
pagou.

**Concluir a compra é uma função no Postgres, não um laço no cliente.** `shop_concluir_lista()`
grava o histórico e avança o preço de referência dos produtos numa transação só — uma queda de
conexão no meio deixaria metade do histórico gravado.

**A cor nunca é a única pista.** As etiquetas de variação trazem seta (↑ ↓) e o percentual em texto
junto do verde/vermelho, então quem não distingue as duas cores continua lendo o dado. Note que a
semântica é invertida em relação a um app financeiro: preço **subindo é ruim** para quem compra.

**`inputMode="decimal"`, nunca `type="number"`.** É o que abre o teclado numérico no celular sem
trazer setinhas no desktop, sem recusar a máscara com ponto de milhar e sem deixar passar `e` e `+`
no iOS.

**O RLS é a segurança de verdade.** A chave pública fica visível no bundle, como é esperado. Quem
impede alguém de ler sua lista não é o front-end: são as policies de [`03_rls.sql`](supabase/03_rls.sql).
Elas são deliberadamente simples — `user_id = auth.uid()`, sem função auxiliar e sem exceção — porque
regra de isolamento que ninguém consegue ler de cabeça é regra que ninguém consegue auditar.

**`react/jsx-uses-vars` está ligado no ESLint por necessidade.** Sem ela, o `no-unused-vars` não
enxerga que `<Botao />` usa a variável `Botao` e acusa ~100 imports falsos. Ruído nessa escala é pior
do que não checar: ninguém acha o aviso verdadeiro no meio dele.

---

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 5174) |
| `npm run build` | Build de produção |
| `npm run preview` | Serve o build — **o service worker só existe aqui**, não no `dev` |
| `npm run checar` | ESLint — pega variável indefinida e hook mal usado |
| `npm run verificar` | 32 verificações: centavos, quantidades, comparação de preços |
| `npm run icones` | Regenera os ícones do PWA |

---

## Como conferir que está tudo certo

```bash
npm run verificar
npm run build && npm run preview
```

Depois, os testes que só a mão faz:

- **O ciclo completo do preço:** crie uma compra, adicione "Café" a R$ 14,12, marque, conclua. Crie
  outra compra, adicione "Café" de novo — o preço vem preenchido. Mude para R$ 15,00 e confirme que
  aparece `↑ R$ 0,88 mais caro (+6,2%)`.
- **Isolamento:** crie duas contas, uma lista em cada, e confirme que nenhuma vê a da outra. Vale
  testar chamando a API direto: `GET /rest/v1/shop_items` com o token de um usuário só pode devolver
  as linhas dele.
- **Centavos:** dois itens de R$ 0,10 e R$ 0,20 têm que somar R$ 0,30. 1,5 kg a R$ 3,33 tem que dar
  R$ 5,00.
- **No aparelho:** instale na tela inicial e confirme tela cheia, ícone e o teclado numérico abrindo
  nos campos de valor.

---

## Estrutura

```
supabase/          SQL: schema, funções e RLS
scripts/           Ícones do PWA e verificação das funções puras
src/
  lib/             money · quantidade · precos · dates · supabase · realtime
  store/           auth · ui (tema, toast) · compra (a lista aberta)
  hooks/           produtos · histórico de preços
  components/      UI, painel de orçamento, item e navegação
  pages/           Uma tela por arquivo
```

## Ainda não tem (mas cabe depois)

Gráfico de evolução do preço · lista compartilhada entre duas pessoas na mesma conta · leitura de
código de barras · categorias de produto com filtro · exportação CSV · comparação entre mercados ·
gravação offline com fila de sincronização.
