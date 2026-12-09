# MiauConecta 🐱

> Um mundo de carinho e conexões.

O **MiauConecta** é uma rede social para tutores de gatos, construída como aplicativo multiplataforma (Android, iOS e web) com **Expo** e **Supabase**.

Com o app, tutores podem:

- publicar dicas, dúvidas e histórias organizadas por categoria (Alimentação, Saúde, Comportamento, Acessórios, Higiene e Adoção);
- curtir, comentar e denunciar publicações e comentários;
- cadastrar seus gatos e vincular publicações a cada um deles;
- criar lembretes de cuidados por gato (ex.: vacina antirrábica);
- receber avisos de curtidas e comentários.

Um painel administrativo permite que moderadores analisem as denúncias recebidas.

| Item | Valor |
| --- | --- |
| Versão | 1.0.0 |
| Plataformas | Android, iOS e web |
| Linguagem | TypeScript (modo estrito) |

---

## Sumário

- [Tecnologias](#tecnologias)
- [Arquitetura e navegação](#arquitetura-e-navegação)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Funcionalidades por tela](#funcionalidades-por-tela)
- [Modelo de dados](#modelo-de-dados)
- [Regras de validação](#regras-de-validação)
- [Como executar](#como-executar)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

---

## Tecnologias

| Camada | Tecnologia | Versão | Uso no projeto |
| --- | --- | --- | --- |
| Framework | Expo | ~58.0.26 | Build, execução e configuração (`app.json`) |
| UI | React Native / React | 0.88.1 / 19.3.0 | Componentes de tela |
| Navegação | Expo Router | ~58.0.32 | Rotas por arquivo, pilha protegida (`Stack.Protected`) e abas (`Tabs`) |
| Web | react-native-web | ~0.21.4 | Execução no navegador |
| Back-end | @supabase/supabase-js | ^2.119.2 | Login, cadastro e consultas às tabelas |
| Sessão | AsyncStorage | ^3.1.1 | Guarda a sessão no celular (na web, usa o armazenamento do navegador) |
| Polyfill | react-native-url-polyfill | ^4.0.0 | Suporte a `URL` exigido pelo Supabase |
| Linguagem | TypeScript | ~6.0.3 | Tipagem estrita, alias `@/*` para `src/*` |

O `app.json` também ativa as rotas tipadas (`typedRoutes`) e o React Compiler (`reactCompiler`).

---

## Arquitetura e navegação

O layout raiz consulta a sessão do Supabase ao abrir o app e escuta mudanças de login (`onAuthStateChange`). Com `Stack.Protected`, quem não tem sessão só vê o **Login**; quem tem sessão vê as **abas** e a rota **Admin**.

Cada tela fala diretamente com o Supabase pelo cliente único em `src/lib/supabase.ts`. Não há servidor próprio entre o app e o banco.

---

## Estrutura de pastas

Cada arquivo dentro de `src/app/` é uma tela (rota). A pasta `(tabs)` agrupa as cinco abas sem aparecer na URL.

```
MiauConecta/
├── app.json                 configuração do Expo (nome, ícones, splash, plugins)
├── package.json             dependências e scripts
├── tsconfig.json            TypeScript estrito + alias @/*
├── assets/                  ícones, splash e imagens
├── scripts/reset-project.js script do template (não usado pelo app)
└── src/
    ├── app/
    │   ├── _layout.tsx      pilha raiz: controla a sessão e as rotas protegidas
    │   ├── login.tsx        login e cadastro
    │   ├── admin.tsx        painel de denúncias (moderadores)
    │   └── (tabs)/
    │       ├── _layout.tsx  barra de abas
    │       ├── index.tsx    Início (feed)
    │       ├── explore.tsx  Explorar (temas)
    │       ├── publicar.tsx Publicar
    │       ├── avisos.tsx   Avisos (notificações)
    │       └── perfil.tsx   Perfil, gatos e lembretes
    ├── lib/supabase.ts      cliente Supabase compartilhado
    ├── components/          componentes do template (não usados pelas telas)
    ├── constants/theme.ts   tema do template
    └── hooks/               hooks de tema do template
```

> As pastas `components/`, `hooks/` e `constants/` vieram do `create-expo-app` e não são importadas pelas telas do MiauConecta: cada tela define suas próprias cores (`COLORS`) e estilos (`StyleSheet`).

---

## Funcionalidades por tela

As abas recarregam os dados sempre que recebem foco (`useFocusEffect`), exceto o Perfil, que carrega uma vez ao abrir.

### Login — `src/app/login.tsx`

- Alterna entre **Entrar** e **Criar conta** na mesma tela.
- O cadastro pede nome completo, nome de usuário, e-mail, senha e confirmação. Nome e usuário são enviados como metadados (`display_name`, `username`) no `supabase.auth.signUp`.
- Se o Supabase exigir confirmação de e-mail, a tela avisa para conferir a caixa de entrada.
- Após o login, o layout raiz detecta a sessão e libera as abas automaticamente.

### Início — `src/app/(tabs)/index.tsx`

- Feed com todas as publicações, das mais novas para as mais antigas, com autor, @usuário, gato vinculado, categoria e tempo relativo ("Há 5 min", "Há 2 dias").
- Busca por texto (título, descrição, autor, usuário, categoria ou nome do gato) e filtro por categoria.
- Curtir e descurtir, com o contador atualizado na hora.
- Abrir os comentários de um post, ler e enviar comentários (até 500 caracteres).
- Denunciar publicação ou comentário pelo menu **⋯**, escolhendo um motivo: spam ou conteúdo enganoso, assédio ou discurso de ódio, conteúdo impróprio, informação perigosa ou falsa, ou outro motivo (com detalhes opcionais).

### Explorar — `src/app/(tabs)/explore.tsx`

- Cartões de temas com ícone e descrição (ex.: Saúde, "Cuidados e bem-estar").
- Ao escolher um tema, lista as publicações daquela categoria; também tem busca por texto.
- É uma visão somente de leitura: não tem curtidas nem comentários.

### Publicar — `src/app/(tabs)/publicar.tsx`

- Formulário com categoria, título (5 a 90 caracteres), descrição (10 a 1.000 caracteres) e, opcionalmente, um dos gatos do usuário.
- O botão só fica ativo quando título e descrição atingem o mínimo.
- Após publicar, mostra uma tela de sucesso com o resumo da publicação.

### Avisos — `src/app/(tabs)/avisos.tsx`

- Lista as notificações do usuário (curtida, comentário, resposta, seguidor ou aviso genérico), com o nome de quem gerou a ação.
- Marca uma notificação como lida ao tocá-la, ou todas de uma vez.
- O app só **lê** a tabela `notifications`: a criação dos avisos depende do banco (por exemplo, gatilhos no Supabase).

### Perfil — `src/app/(tabs)/perfil.tsx`

- Mostra e edita nome, nome de usuário e bio, além do total de publicações.
- Cadastro de gatos (nome obrigatório; idade e raça opcionais) e remoção com confirmação.
- Ficha de cada gato: ao abrir, lista as publicações vinculadas a ele.
- Lembretes de cuidados: título, descrição opcional, data (AAAA-MM-DD) e gato; podem ser marcados como concluídos ou excluídos.
- Botão para sair da conta.

### Admin — `src/app/admin.tsx`

- Só mostra conteúdo se o usuário estiver na tabela `app_admins`.
- Reúne denúncias de publicações e de comentários, com o conteúdo denunciado e o autor.
- Resumo de denúncias pendentes e em análise, filtro por status e campo de anotações do moderador.
- Status possíveis: `pendente`, `em_analise`, `resolvida` e `rejeitada`.
- Não há botão no app que leve a essa tela: o acesso é pela rota `/admin`.

---

## Modelo de dados

O app acessa dez tabelas do Supabase, além da autenticação (`auth.users`).

| Tabela | Colunas usadas pelo app | Usada em |
| --- | --- | --- |
| `profiles` | id, display_name, username, bio | Início, Explorar, Avisos, Perfil, Admin |
| `posts` | id, user_id, category, title, description, cat_id, created_at | Início, Explorar, Publicar, Perfil, Admin |
| `cats` | id, user_id, name, age, breed | Publicar, Perfil, Início, Explorar |
| `likes` | post_id, user_id | Início |
| `comments` | id, post_id, user_id, content, created_at | Início, Admin |
| `notifications` | id, recipient_id, actor_id, post_id, type, message, is_read, created_at | Avisos |
| `care_reminders` | id, user_id, cat_id, title, description, reminder_type, reminder_date, is_completed, created_at | Perfil |
| `post_reports` | id, post_id, reporter_id, reason, details, status, admin_notes, created_at | Início, Admin |
| `comment_reports` | id, comment_id, reporter_id, reason, details, status, admin_notes, created_at | Início, Admin |
| `app_admins` | user_id | Admin |

## Regras de validação

As validações são feitas no app, antes de cada envio ao Supabase.

| Onde | Regra |
| --- | --- |
| Login e cadastro | E-mail e senha obrigatórios; senha com no mínimo 8 caracteres; e-mail salvo em minúsculas |
| Cadastro | Nome e usuário obrigatórios; senha e confirmação iguais; usuário salvo em minúsculas |
| Publicação | Título de 5 a 90 caracteres; descrição de 10 a 1.000; categoria entre as seis fixas; gato opcional |
| Comentário | Não pode ser vazio; até 500 caracteres |
| Denúncia | Motivo obrigatório; detalhes opcionais (até 500 caracteres); uma denúncia por usuário e item |
| Curtida | Uma por usuário e post; tocar de novo remove |
| Perfil | Nome obrigatório |
| Gato | Nome obrigatório; idade e raça em texto livre |
| Lembrete | Gato e título obrigatórios; data no formato AAAA-MM-DD e válida no calendário; tipo gravado como `geral` |
| Acesso | Sem sessão, só o Login fica disponível; com sessão, as abas e o Admin |
| Moderação | O usuário precisa estar em `app_admins` para ver e alterar denúncias |

---

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/)
- Um projeto no [Supabase](https://supabase.com/) com as tabelas descritas acima
- O app [Expo Go](https://expo.dev/go) no celular, ou um emulador, ou um navegador

### Passo a passo

1. Clone o repositório:

   ```bash
   git clone https://github.com/OtavioReisFerrero/MiauConecta.git
   cd MiauConecta
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Crie um arquivo `.env` na raiz com as chaves do Supabase (o `.gitignore` já impede que ele seja enviado ao GitHub):

   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://<seu-projeto>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<sua-chave-anon>
   ```

4. Inicie o servidor de desenvolvimento:

   ```bash
   npx expo start
   ```

   Também é possível usar `npm run android`, `npm run ios` ou `npm run web`.

5. Leia o QR code com o Expo Go ou escolha o emulador ou o navegador no terminal.

6. Para acessar o painel de moderação, insira o `id` do usuário na tabela `app_admins` e abra a rota `/admin`.

> Sem as duas variáveis de ambiente, o cliente Supabase não é criado corretamente e nenhuma tela carrega dados.

---

<p align="center">Feito com carinho para quem ama gatos. ♡</p>
