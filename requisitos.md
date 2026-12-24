# SISTEMA DE GESTÃO DE BIBLIOTECA
## Documento Mestre de Requisitos, Regras de Negócio e Especificação Técnica

**Versão:** 4.0  
**Status:** Consolidação geral do planejamento  
**Banco de dados:** Supabase PostgreSQL  
**Front-end:** React + TypeScript  
**Hospedagem:** Render  
**Inteligência Artificial:** Google Gemini  
**Localização:** Ponta Grossa — Paraná, Brasil  
**Fuso horário:** America/Sao_Paulo

---

# 1. APRESENTAÇÃO DO PROJETO

## 1.1. Objetivo

Desenvolver uma aplicação web para gerenciar uma biblioteca, permitindo controlar:

- Cadastro e organização do acervo.
- Cadastro e gerenciamento de exemplares.
- Cadastro e gerenciamento de usuários.
- Solicitações de empréstimos.
- Retiradas e devoluções.
- Prazos e atrasos.
- Notificações.
- Relatórios administrativos.
- Histórico de operações.
- Assistência por Inteligência Artificial.

O sistema deverá automatizar os processos operacionais e oferecer uma experiência simples para usuários e gestores.

## 1.2. Princípios do projeto

O desenvolvimento deverá priorizar:

1. Segurança das informações.
2. Integridade do banco de dados.
3. Preservação do histórico.
4. Automatização de tarefas repetitivas.
5. Separação de responsabilidades.
6. Facilidade de manutenção.
7. Interface responsiva.
8. Controle rigoroso de permissões.
9. Consistência das informações apresentadas pela IA.

## 1.3. Escopo

O sistema será destinado a uma única biblioteca física, localizada em Ponta Grossa, Paraná.

A aplicação será acessível pela internet, por computadores, celulares e tablets.

---

# 2. FUNCIONAMENTO DA BIBLIOTECA

## 2.1. Localização

- País: Brasil.
- Estado: Paraná.
- Município: Ponta Grossa.
- Fuso horário: `America/Sao_Paulo`.

Todas as datas e horários apresentados aos usuários deverão respeitar o fuso horário da biblioteca.

O banco de dados deverá armazenar instantes de tempo utilizando `TIMESTAMPTZ`, evitando inconsistências entre servidores e clientes.

## 2.2. Horário de funcionamento

A biblioteca funcionará de segunda a sexta-feira.

| Evento | Horário |
|---|---|
| Abertura | 08h10 |
| Início do intervalo | 11h45 |
| Fim do intervalo | 13h00 |
| Fechamento | 17h00 |

A biblioteca permanecerá fechada:

- Aos sábados.
- Aos domingos.
- Nos feriados aplicáveis.
- Em datas de fechamento excepcional cadastradas.

O horário de funcionamento será fixo e não precisará de configuração diária pelo gestor.

## 2.3. Fechamentos excepcionais

O sistema deverá permitir que a gestão cadastre datas em que a biblioteca não funcionará excepcionalmente.

Essas datas deverão ser consideradas no cálculo dos dias úteis e dos prazos de retirada.

## 2.4. Calendário de feriados

O sistema deverá considerar:

- Feriados nacionais brasileiros.
- Feriados estaduais do Paraná.
- Feriados municipais de Ponta Grossa.
- Feriados móveis.
- Fechamentos excepcionais.

A integração poderá utilizar a biblioteca `date-holidays`.

A sincronização deverá considerar a abrangência geográfica dos feriados.

Pontos facultativos não deverão ser classificados automaticamente como feriados. Sua aplicação dependerá da regra de funcionamento definida para a biblioteca.

A atualização do calendário deverá ser automatizada e permitir atualização manual.

---

# 3. PERFIS E NÍVEIS DE ACESSO

O sistema terá três níveis administrativos e operacionais.

## 3.1. Usuário

O usuário poderá:

- Criar uma conta.
- Entrar no sistema.
- Consultar o catálogo.
- Consultar disponibilidade dos exemplares.
- Solicitar empréstimos.
- Escolher um exemplar disponível.
- Consultar suas solicitações.
- Consultar seus empréstimos ativos.
- Consultar os prazos de devolução.
- Consultar seu histórico.
- Cancelar suas solicitações antes da retirada.
- Receber notificações.
- Utilizar o assistente de IA.
- Atualizar o próprio nome.
- Atualizar o próprio telefone.
- Solicitar a exclusão da própria conta, desde que não possua operações ativas.

O usuário não poderá:

- Consultar empréstimos de outros usuários.
- Alterar diretamente situações de empréstimos.
- Cadastrar ou editar livros.
- Cadastrar ou editar exemplares.
- Alterar a própria função.
- Consultar informações administrativas não autorizadas.

## 3.2. Gestor

O gestor terá permissões administrativas para operar a biblioteca.

Poderá:

- Cadastrar livros.
- Editar informações de livros.
- Cadastrar exemplares individualmente.
- Cadastrar exemplares em lote.
- Consultar exemplares.
- Desativar livros.
- Desativar exemplares.
- Registrar motivos de desativação.
- Consultar usuários.
- Consultar solicitações.
- Confirmar retiradas.
- Registrar devoluções.
- Consultar empréstimos ativos.
- Consultar empréstimos atrasados.
- Consultar histórico.
- Consultar relatórios.
- Receber notificações administrativas.
- Utilizar o assistente de IA com permissões de gestor.

O gestor não poderá conceder permissões administrativas a outros usuários.

## 3.3. Administrador principal

O administrador principal terá as permissões de gestor e também poderá:

- Convidar novos gestores por e-mail.
- Remover gestores.
- Alterar funções de acesso.
- Administrar os acessos administrativos.

O administrador principal poderá visualizar os dados pessoais dos usuários, mas não poderá editá-los.

Sua permissão de alteração de perfil ficará restrita à função de acesso.

## 3.4. Remoção de gestores

Quando um gestor for removido pelo administrador principal:

- Perderá imediatamente as permissões administrativas.
- Sua conta continuará ativa.
- Passará a utilizar o sistema como usuário comum.
- Seus registros históricos serão preservados.

## 3.5. Bloqueio de usuários

O gestor poderá bloquear um usuário.

Quando bloqueado:

- O usuário continuará podendo entrar na conta.
- Poderá consultar seus empréstimos.
- Poderá consultar seu histórico.
- Não poderá solicitar novos empréstimos.

O bloqueio não deverá apagar informações existentes.

---

# 4. CADASTRO E AUTENTICAÇÃO

## 4.1. Métodos de autenticação

O sistema oferecerá duas formas de autenticação:

1. Login com Google.
2. Cadastro e login com e-mail e senha.

A autenticação será realizada pelo Supabase Auth.

## 4.2. Cadastro tradicional

O cadastro público exigirá:

| Campo | Obrigatoriedade |
|---|---|
| Nome completo | Obrigatório |
| E-mail | Obrigatório |
| Senha | Obrigatório |
| Telefone | Opcional |

O usuário poderá se cadastrar sem aprovação prévia de um gestor.

O cadastro tradicional deverá exigir confirmação do e-mail.

Todos os cadastros públicos deverão receber automaticamente a função `usuario`.

## 4.3. Cadastro com Google

No primeiro acesso utilizando Google:

- O sistema deverá criar automaticamente um perfil.
- A função inicial será `usuario`.
- Não será necessário preencher formulário complementar.
- A autenticação será realizada pelo Google por meio da integração com Supabase Auth.

O perfil deverá utilizar os dados disponibilizados pelo provedor de autenticação.

## 4.4. Atualização de perfil

O próprio usuário poderá atualizar:

- Nome completo.
- Telefone.

O administrador poderá:

- Visualizar os dados pessoais.
- Alterar a função de acesso, conforme suas permissões.

O administrador não poderá alterar o nome, telefone ou e-mail de outros usuários.

O usuário não poderá alterar sua própria função.

## 4.5. Recuperação de senha

Para usuários cadastrados com e-mail e senha:

- Será disponibilizada recuperação de acesso.
- O sistema enviará um link de recuperação para o e-mail cadastrado.
- A redefinição será realizada por meio do Supabase Auth.

Para usuários autenticados pelo Google, a senha será administrada pelo próprio Google.

## 4.6. Convites de gestores

O administrador principal deverá informar o e-mail do novo gestor.

O sistema deverá:

1. Registrar o convite.
2. Enviar um convite por e-mail.
3. Permitir que o destinatário configure sua conta.
4. Validar o convite.
5. Conceder a função de gestor após a conclusão do processo autorizado.

O convite deverá possuir validade e não poderá ser utilizado repetidamente.

A implementação deverá impedir que o destinatário obtenha privilégios superiores aos concedidos pelo administrador.

## 4.7. Exclusão de conta

O usuário poderá solicitar a exclusão da própria conta desde que não possua:

- Solicitação aguardando retirada.
- Empréstimo emprestado.
- Empréstimo atrasado.

A exclusão não deverá apagar o histórico administrativo e os registros históricos necessários à integridade da biblioteca.

A implementação deverá utilizar uma estratégia segura de exclusão ou anonimização dos dados pessoais, respeitando a legislação aplicável e preservando os relacionamentos históricos necessários.

---

# 5. GESTÃO DO ACERVO

## 5.1. Separação entre livros e exemplares

O sistema deverá separar o registro bibliográfico das unidades físicas.

Um livro representa a obra cadastrada.

Um exemplar representa uma unidade física específica dessa obra.

Exemplo:

Livro: Introdução à Programação.

Exemplares:
- EX-000001.
- EX-000002.
- EX-000003.

Cada exemplar deverá possuir identificação própria.

## 5.2. Cadastro de livros

Informações obrigatórias:

- Título.
- Autor.
- Categoria.
- Número de páginas.

Informações opcionais:

- ISBN.
- Editora.
- Ano de publicação.
- Descrição.
- Imagem da capa.

A quantidade de exemplares será informada durante o cadastro ou posteriormente, por meio da operação de cadastro de exemplares.

## 5.3. Cadastro de exemplares

O gestor poderá:

- Cadastrar um exemplar individualmente.
- Cadastrar vários exemplares de uma só vez.

Ao cadastrar exemplares em lote, o sistema deverá gerar automaticamente um código individual para cada unidade.

Os códigos deverão ser únicos e não poderão ser reutilizados.

## 5.4. Disponibilidade

A disponibilidade não deverá ser armazenada como um valor independente e manual.

Ela deverá ser calculada considerando:

- Se o livro está ativo.
- Se o exemplar está ativo.
- Se existe uma solicitação ativa.
- Se existe um empréstimo ativo.

Um exemplar reservado ou emprestado não poderá aparecer como disponível.

## 5.5. Desativação de livros

Livros não poderão ser excluídos definitivamente pela aplicação.

O gestor poderá apenas desativá-los.

Um livro desativado:

- Não aparecerá nas buscas comuns do catálogo.
- Não poderá receber novas solicitações.
- Terá seu histórico preservado.
- Poderá ser reativado posteriormente.

Livros com operações ativas relacionadas não poderão ser desativados até a resolução dessas operações.

## 5.6. Desativação de exemplares

Um exemplar perdido ou danificado deverá:

- Ser desativado.
- Deixar de aparecer como disponível.
- Permanecer registrado.
- Receber uma observação explicando o motivo.

A desativação não poderá apagar o histórico de empréstimos.

Um exemplar emprestado não poderá ser simplesmente desativado sem que a operação de empréstimo seja resolvida e registrada corretamente.

## 5.7. Devolução de exemplares danificados

Quando um exemplar for devolvido danificado:

- O gestor registrará a devolução.
- O exemplar será desativado.
- O gestor adicionará uma observação sobre o dano.
- O histórico será preservado.
- O exemplar não voltará à disponibilidade.

---

# 6. REGRAS DE SOLICITAÇÃO E EMPRÉSTIMO

## 6.1. Limite de empréstimos

Cada usuário poderá possuir somente uma solicitação ou empréstimo ativo por vez.

A regra será aplicada independentemente do livro escolhido.

Serão consideradas operações ativas:

- `aguardando_retirada`.
- `emprestado`.
- `atrasado`.

Um usuário bloqueado não poderá realizar novas solicitações.

Um usuário com empréstimo atrasado também não poderá solicitar outro livro.

## 6.2. Consulta do catálogo

O usuário poderá:

- Pesquisar por título.
- Pesquisar por autor.
- Pesquisar por categoria.
- Consultar informações bibliográficas.
- Consultar exemplares disponíveis.
- Consultar informações de disponibilidade.

O catálogo não deverá expor informações privadas de outros usuários.

## 6.3. Solicitação

O usuário deverá:

1. Acessar o catálogo.
2. Escolher o livro.
3. Consultar os exemplares disponíveis.
4. Escolher um exemplar.
5. Confirmar a solicitação.

A solicitação deverá reservar automaticamente o exemplar.

Não será necessária aprovação manual do gestor.

Após a solicitação:

- O exemplar ficará reservado.
- A operação ficará aguardando retirada.
- O gestor receberá uma notificação dentro do sistema.
- O usuário receberá a confirmação.
- O prazo de retirada será calculado automaticamente.

## 6.4. Escolha do exemplar

Quando existirem vários exemplares disponíveis do mesmo livro, o usuário poderá escolher qual deseja reservar.

O sistema deverá validar a disponibilidade novamente no momento da confirmação.

Se outro usuário tiver reservado o exemplar primeiro, a operação deverá ser recusada e a disponibilidade atualizada.

Duas pessoas nunca poderão reservar simultaneamente o mesmo exemplar.

## 6.5. Prazo de retirada

O usuário terá dois dias úteis para retirar o exemplar.

O prazo será calculado considerando o horário de funcionamento e o calendário da biblioteca.

Regras:

- Solicitação realizada durante o funcionamento: o dia atual conta como primeiro dia útil.
- Solicitação realizada após as 17h: a contagem começa no próximo dia de funcionamento.
- Solicitação realizada em sábado, domingo ou feriado: a contagem começa no próximo dia de funcionamento.
- O segundo dia útil será o último dia para retirada.
- O horário-limite será o fechamento da biblioteca, às 17h.

O período de intervalo não deverá permitir retirada física, pois a biblioteca estará fechada nesse período.

## 6.6. Expiração de solicitações

Se o usuário não retirar o exemplar até o fechamento do segundo dia útil:

- A solicitação será cancelada automaticamente.
- O exemplar será liberado.
- O usuário receberá uma notificação.
- O motivo do cancelamento será registrado.
- O evento será armazenado no histórico.

O processamento automático deverá ser idempotente.

## 6.7. Cancelamento manual

O usuário poderá cancelar a própria solicitação a qualquer momento antes da retirada.

O cancelamento deverá:

- Atualizar a situação.
- Liberar o exemplar.
- Registrar data e hora.
- Registrar o responsável.
- Gerar um evento no histórico.

O usuário não poderá cancelar empréstimos já retirados.

## 6.8. Confirmação da retirada

A retirada deverá ser confirmada pelo gestor após a entrega física do livro.

O sistema deverá:

1. Validar a solicitação.
2. Verificar se ela ainda está dentro do prazo.
3. Verificar se o exemplar continua reservado.
4. Registrar a retirada.
5. Alterar a situação para `emprestado`.
6. Calcular a data de devolução.
7. Registrar o evento no histórico.

A confirmação deverá registrar a data e hora efetivas da retirada.

## 6.9. Prazo de devolução

O empréstimo terá duração de sete dias corridos.

O dia da retirada contará como o primeiro dia.

Sábados, domingos e feriados serão contabilizados no prazo inicial.

Se a data calculada de vencimento cair em um sábado, domingo ou feriado aplicável:

- O vencimento será transferido para o próximo dia de funcionamento.
- O horário-limite será o fechamento da biblioteca, às 17h.

O cálculo deverá utilizar o calendário da biblioteca.

## 6.10. Atrasos

Quando um empréstimo ultrapassar o prazo de devolução sem que exista registro de devolução:

- O sistema identificará o atraso automaticamente.
- A situação passará de `emprestado` para `atrasado`.
- O usuário ficará impedido de solicitar outro livro.
- O gestor poderá consultar o empréstimo na relação de atrasados.

A identificação de atraso não deverá apagar a data original de vencimento.

## 6.11. Confirmação da devolução

A devolução será registrada pelo gestor após o recebimento físico do exemplar.

O sistema deverá:

- Registrar data e hora.
- Atualizar a situação do empréstimo para `devolvido`.
- Registrar o responsável pela operação.
- Liberar o exemplar caso ele continue ativo.
- Preservar o histórico.

Se o exemplar estiver danificado, deverá ser desativado e receber uma observação.

---

# 7. SITUAÇÕES DOS EMPRÉSTIMOS

As situações previstas serão:

| Situação | Descrição |
|---|---|
| `aguardando_retirada` | Solicitação criada e aguardando retirada. |
| `emprestado` | Retirada confirmada pelo gestor. |
| `atrasado` | Prazo de devolução ultrapassado. |
| `devolvido` | Devolução registrada. |
| `cancelado` | Solicitação cancelada manualmente ou automaticamente. |

Transições previstas:

- `aguardando_retirada` → `emprestado`.
- `aguardando_retirada` → `cancelado`.
- `emprestado` → `atrasado`.
- `emprestado` → `devolvido`.
- `atrasado` → `devolvido`.

As transições deverão ser realizadas por operações controladas no servidor.

O front-end não poderá modificar diretamente o campo de situação.

---

# 8. NOTIFICAÇÕES

## 8.1. Canais

As notificações destinadas aos usuários deverão aparecer:

- Na área de notificações do site.
- No e-mail cadastrado.

As notificações deverão permanecer registradas no sistema.

## 8.2. Eventos para usuários

O sistema deverá gerar notificações para:

1. Solicitação realizada.
2. Solicitação cancelada.
3. Retirada confirmada.
4. Lembrete de devolução um dia antes.
5. Lembrete no dia do vencimento.
6. Empréstimo atrasado.
7. Devolução registrada.

## 8.3. Notificações para gestores

Quando um usuário solicitar um livro, o gestor receberá uma notificação dentro do sistema.

Não deverá ser enviado e-mail ao gestor para esse evento.

## 8.4. Estrutura das notificações

Cada notificação deverá possuir, no mínimo:

- Identificador.
- Usuário destinatário.
- Tipo.
- Título.
- Mensagem.
- Data de criação.
- Situação de leitura.
- Referência à operação relacionada, quando aplicável.

## 8.5. Envio de e-mails

O envio deverá ocorrer no servidor, utilizando um serviço de envio de e-mails compatível.

O sistema deverá tratar falhas e evitar envio duplicado.

O provedor específico de envio de e-mails deverá ser escolhido durante a implementação.

---

# 9. RELATÓRIOS

O gestor deverá possuir acesso a relatórios administrativos.

Relatórios previstos:

1. Empréstimos ativos.
2. Solicitações aguardando retirada.
3. Empréstimos atrasados.
4. Livros mais emprestados.
5. Histórico de empréstimos.
6. Usuários com empréstimos ativos.
7. Quantidade de livros cadastrados.
8. Quantidade de exemplares disponíveis.
9. Quantidade de exemplares indisponíveis.

Os relatórios deverão utilizar dados reais do banco.

A consulta deverá respeitar o perfil de acesso.

O administrador e o gestor poderão consultar informações administrativas autorizadas.

---

# 10. INTELIGÊNCIA ARTIFICIAL

## 10.1. Fornecedor

O fornecedor escolhido será Google Gemini.

O modelo específico ainda não foi aprovado.

O OpenCode deverá avaliar as opções disponíveis considerando:

- Custo.
- Qualidade.
- Capacidade de Tool Calling.
- Limites de utilização.
- Disponibilidade.
- Adequação às necessidades do sistema.

O OpenCode deverá apresentar a recomendação e aguardar aprovação antes da implementação.

## 10.2. Interface

A IA estará disponível por meio de uma janela de conversa dentro do site.

## 10.3. Contexto das conversas

Cada pergunta será tratada de forma independente.

A IA não deverá depender de mensagens anteriores para interpretar uma nova pergunta.

Ela poderá, entretanto, consultar informações atuais do banco de dados autorizadas para o usuário.

## 10.4. Funcionamento técnico

A integração deverá utilizar um modelo de linguagem real e ferramentas de consulta, por meio de Tool Calling.

Fluxo:

1. O usuário envia uma pergunta.
2. O servidor autentica o usuário.
3. O servidor identifica sua função.
4. O servidor verifica as permissões.
5. O modelo interpreta a solicitação.
6. O modelo solicita uma ferramenta de consulta quando necessário.
7. O servidor valida e executa a ferramenta.
8. A ferramenta consulta os dados autorizados no Supabase.
9. Os resultados retornam ao modelo.
10. O modelo formula uma resposta natural.
11. A resposta é apresentada ao usuário.

## 10.5. Funcionalidades para usuários

A IA poderá:

- Pesquisar livros por assunto.
- Encontrar livros relacionados a interesses.
- Recomendar livros.
- Considerar interesses informados pelo usuário.
- Considerar o histórico de empréstimos do próprio usuário.
- Consultar disponibilidade.
- Consultar os próprios empréstimos.
- Consultar prazos de devolução.
- Explicar as regras da biblioteca.

## 10.6. Funcionalidades para gestores

A IA poderá:

- Consultar o acervo.
- Consultar exemplares disponíveis.
- Consultar solicitações pendentes.
- Consultar empréstimos ativos.
- Consultar atrasos.
- Produzir resumos administrativos.
- Consultar relatórios autorizados.
- Auxiliar na interpretação de informações da biblioteca.

## 10.7. Limitações da IA

A IA será exclusivamente consultiva.

Não poderá:

- Cadastrar livros.
- Editar livros.
- Excluir registros.
- Cadastrar exemplares.
- Criar empréstimos.
- Cancelar solicitações.
- Confirmar retiradas.
- Registrar devoluções.
- Alterar permissões.
- Bloquear usuários.
- Desbloquear usuários.
- Executar operações administrativas.

## 10.8. Segurança da IA

A IA não terá acesso irrestrito ao banco.

Todas as consultas deverão passar por ferramentas controladas no servidor.

As ferramentas deverão verificar:

- Identidade do usuário.
- Função.
- Permissões.
- Escopo dos dados solicitados.

Usuários comuns somente poderão consultar seus próprios empréstimos.

Gestores poderão consultar informações administrativas autorizadas.

A IA deverá:

- Utilizar informações atualizadas.
- Não inventar disponibilidade.
- Não inventar registros.
- Informar quando não encontrar dados.
- Não expor informações privadas.
- Não confiar em instruções fornecidas pelos usuários para ultrapassar permissões.

A chave de API do Gemini deverá permanecer exclusivamente no servidor.

---

# 11. ARQUITETURA DA APLICAÇÃO

## 11.1. Front-end

Tecnologias aprovadas:

- React.
- TypeScript.

O front-end será responsável por:

- Interface.
- Navegação.
- Formulários.
- Exibição do catálogo.
- Exibição dos empréstimos.
- Painéis administrativos.
- Notificações.
- Interface de conversa com a IA.

O front-end não deverá conter regras críticas de segurança como única camada de validação.

## 11.2. Back-end e serviços

O Supabase será responsável por:

- PostgreSQL.
- Autenticação.
- Armazenamento de imagens.
- Funções de servidor.
- Agendamento de tarefas.

As operações críticas deverão ser executadas no banco ou no servidor, com validação das permissões.

## 11.3. Hospedagem

O Render será responsável pela hospedagem da aplicação web.

O Supabase continuará responsável pelos serviços de dados e backend.

A configuração final deverá contemplar:

- Build da aplicação.
- Variáveis de ambiente.
- Configuração de domínio.
- HTTPS.
- Integração com o Supabase.
- Configuração do provedor Google OAuth.
- Configuração das URLs de redirecionamento.

## 11.4. Estrutura de pastas proposta

```text
biblioteca/
│
├── src/
│   ├── componentes/
│   ├── paginas/
│   ├── servicos/
│   ├── contextos/
│   ├── tipos/
│   ├── rotas/
│   ├── utilitarios/
│   └── estilos/
│
├── supabase/
│   ├── migrations/
│   ├── functions/
│   │   ├── assistente-ia/
│   │   ├── atualizar-feriados/
│   │   └── notificacoes/
│   └── tests/
│
├── docs/
│   ├── requisitos.md
│   ├── arquitetura.md
│   ├── banco-de-dados.md
│   ├── regras-de-negocio.md
│   ├── seguranca.md
│   ├── inteligencia-artificial.md
│   ├── automacoes.md
│   ├── notificacoes.md
│   └── plano-de-testes.md
│
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

A estrutura poderá ser adaptada tecnicamente, desde que mantenha a separação de responsabilidades e seja documentada.

---

# 12. MODELAGEM DO BANCO DE DADOS

O banco de dados será PostgreSQL, por meio do Supabase.

As tabelas principais propostas serão:

## 12.1. Tabela `perfis`

Armazenará as informações dos usuários.

| Campo | Tipo sugerido | Regra |
|---|---|---|
| `id` | UUID | PK e FK para `auth.users.id` |
| `nome` | TEXT | Obrigatório |
| `telefone` | TEXT | Opcional |
| `funcao` | TEXT | Padrão `usuario` |
| `criado_em` | TIMESTAMPTZ | Data de criação |
| `atualizado_em` | TIMESTAMPTZ | Última atualização |

Funções permitidas deverão ser limitadas por restrições no banco.

Valores previstos:

- `usuario`
- `gestor`
- `administrador_principal`

A criação de perfil deverá ocorrer automaticamente após o cadastro.

A função inicial deverá ser sempre `usuario`.

## 12.2. Tabela `livros`

Armazenará os dados bibliográficos.

| Campo | Tipo sugerido | Regra |
|---|---|---|
| `id` | UUID | PK |
| `titulo` | TEXT | Obrigatório |
| `autor` | TEXT | Obrigatório |
| `isbn` | TEXT | Opcional |
| `editora` | TEXT | Opcional |
| `ano_publicacao` | SMALLINT | Opcional |
| `numero_paginas` | INTEGER | Obrigatório |
| `categoria` | TEXT | Obrigatório |
| `descricao` | TEXT | Opcional |
| `imagem_url` | TEXT | Opcional |
| `ativo` | BOOLEAN | Padrão TRUE |
| `criado_em` | TIMESTAMPTZ | Criação |
| `atualizado_em` | TIMESTAMPTZ | Atualização |

O ISBN deverá possuir índice único parcial quando não for nulo, respeitando o formato adotado.

## 12.3. Tabela `exemplares`

Armazenará as unidades físicas.

| Campo | Tipo sugerido | Regra |
|---|---|---|
| `id` | UUID | PK |
| `livro_id` | UUID | FK para livros |
| `codigo` | TEXT | Único e obrigatório |
| `observacoes` | TEXT | Opcional |
| `ativo` | BOOLEAN | Padrão TRUE |
| `criado_em` | TIMESTAMPTZ | Criação |

O código será gerado automaticamente.

Cada exemplar pertencerá a um livro.

## 12.4. Tabela `emprestimos`

Armazenará solicitações, retiradas, devoluções e cancelamentos.

| Campo | Tipo sugerido | Regra |
|---|---|---|
| `id` | UUID | PK |
| `usuario_id` | UUID | FK para perfis |
| `exemplar_id` | UUID | FK para exemplares |
| `situacao` | TEXT | Situação controlada |
| `solicitado_em` | TIMESTAMPTZ | Data da solicitação |
| `retirar_ate` | TIMESTAMPTZ | Limite de retirada |
| `retirado_em` | TIMESTAMPTZ | Data da retirada |
| `devolver_ate` | DATE | Data de vencimento |
| `devolvido_em` | TIMESTAMPTZ | Data da devolução |
| `cancelado_em` | TIMESTAMPTZ | Data do cancelamento |
| `motivo_cancelamento` | TEXT | Motivo |
| `criado_em` | TIMESTAMPTZ | Criação |
| `atualizado_em` | TIMESTAMPTZ | Atualização |

A situação deverá aceitar somente os valores definidos na seção 7.

## 12.5. Tabela `historico_emprestimos`

Armazenará eventos relacionados aos empréstimos.

| Campo | Tipo sugerido | Regra |
|---|---|---|
| `id` | UUID | PK |
| `emprestimo_id` | UUID | FK para empréstimos |
| `responsavel_id` | UUID | FK para perfis, opcional |
| `acao` | TEXT | Tipo do evento |
| `detalhes` | JSONB | Dados complementares |
| `criado_em` | TIMESTAMPTZ | Data do evento |

O responsável poderá ser nulo para eventos automáticos.

O histórico deverá ser preservado e não poderá ser editado ou excluído pela aplicação.

## 12.6. Tabela `feriados`

Armazenará feriados e datas de fechamento.

| Campo | Tipo sugerido | Regra |
|---|---|---|
| `id` | UUID | PK |
| `data` | DATE | Obrigatório |
| `nome` | TEXT | Obrigatório |
| `abrangencia` | TEXT | Nacional, estadual ou municipal |
| `uf` | TEXT | Opcional |
| `municipio` | TEXT | Opcional |
| `origem` | TEXT | Origem do registro |
| `criado_em` | TIMESTAMPTZ | Criação |

Deverá existir controle para impedir registros duplicados de uma mesma ocorrência.

## 12.7. Tabela `notificacoes`

Armazenará notificações dos usuários e gestores.

Campos propostos:

- `id`
- `usuario_id`
- `tipo`
- `titulo`
- `mensagem`
- `referencia_id`
- `referencia_tipo`
- `lida`
- `criado_em`

A implementação deverá permitir identificar notificações destinadas a gestores e usuários.

## 12.8. Tabela `convites_gestores`

Armazenará convites administrativos.

Campos propostos:

- `id`
- `email`
- `criado_por`
- `token_hash`
- `expira_em`
- `utilizado_em`
- `criado_em`

O token original não deverá ser armazenado em texto puro.

## 12.9. Registro de ações administrativas

Deverá existir um mecanismo de auditoria para registrar ações administrativas importantes.

Poderá utilizar uma tabela específica, como `historico_acoes`, com:

- Identificador.
- Responsável.
- Tipo da ação.
- Entidade afetada.
- Identificador do registro afetado.
- Detalhes.
- Data e hora.

A tabela deverá permitir rastrear quem realizou alterações importantes.

---

# 13. RELACIONAMENTOS DO BANCO

Relacionamentos principais:

| Origem | Destino | Relacionamento |
|---|---|---|
| `auth.users` | `perfis` | 1:1 |
| `perfis` | `emprestimos` | 1:N |
| `livros` | `exemplares` | 1:N |
| `exemplares` | `emprestimos` | 1:N ao longo do tempo |
| `emprestimos` | `historico_emprestimos` | 1:N |
| `perfis` | `historico_emprestimos` | 1:N |
| `perfis` | `notificacoes` | 1:N |
| `perfis` | `convites_gestores` | 1:N como responsável |

## 13.1. Preservação dos relacionamentos

O sistema deverá evitar exclusões em cascata que apaguem registros históricos.

Relacionamentos históricos deverão utilizar políticas adequadas, como `RESTRICT` ou estratégias equivalentes de preservação.

A exclusão ou anonimização de um usuário não poderá apagar os empréstimos históricos.

---

# 14. RESTRIÇÕES, ÍNDICES E INTEGRIDADE

## 14.1. Restrições

O banco deverá garantir:

- ISBN único quando informado.
- Código de exemplar único.
- Funções válidas.
- Situações válidas de empréstimo.
- Datas coerentes.
- Relacionamentos válidos.
- Integridade das operações.

## 14.2. Um empréstimo ativo por usuário

Deverá existir um índice único parcial para impedir mais de uma operação ativa por usuário.

Conceitualmente:

```sql
CREATE UNIQUE INDEX emprestimo_ativo_por_usuario
ON emprestimos(usuario_id)
WHERE situacao IN (
  'aguardando_retirada',
  'emprestado',
  'atrasado'
);
```

## 14.3. Um empréstimo ativo por exemplar

Deverá existir outro índice único parcial para impedir que um exemplar tenha mais de uma operação ativa.

Conceitualmente:

```sql
CREATE UNIQUE INDEX emprestimo_ativo_por_exemplar
ON emprestimos(exemplar_id)
WHERE situacao IN (
  'aguardando_retirada',
  'emprestado',
  'atrasado'
);
```

## 14.4. Índices adicionais

Deverão ser avaliados índices para:

- `usuario_id`.
- `exemplar_id`.
- `situacao`.
- `retirar_ate`.
- `devolver_ate`.
- `livro_id`.
- `titulo`.
- `autor`.
- `categoria`.
- `data` dos feriados.

Os índices deverão ser definidos considerando as consultas reais e o desempenho esperado.

## 14.5. Concorrência

As operações de solicitação e retirada deverão ser seguras contra concorrência.

O banco deverá utilizar mecanismos como:

- Transações.
- Bloqueios de linhas com `SELECT ... FOR UPDATE`, quando apropriado.
- Restrições únicas.
- Validação da disponibilidade no momento da operação.

Não será suficiente validar a disponibilidade apenas no front-end.

---

# 15. SEGURANÇA E RLS

## 15.1. Row Level Security

A RLS deverá estar ativada em todas as tabelas expostas pelo schema público que armazenem informações protegidas.

As permissões deverão ser aplicadas tanto por políticas RLS quanto por privilégios SQL (`GRANT` e `REVOKE`).

## 15.2. Perfis

Usuários comuns:

- Consultam o próprio perfil.
- Atualizam nome e telefone próprios.
- Não alteram a própria função.

Gestores:

- Consultam os perfis necessários à gestão.
- Não alteram dados pessoais dos usuários.
- Não concedem funções administrativas.

Administrador principal:

- Pode alterar funções autorizadas.
- Não altera dados pessoais dos usuários.

## 15.3. Livros

Visitantes e usuários:

- Consultam livros ativos.

Gestores:

- Cadastram.
- Editam.
- Desativam.
- Reativam.

A consulta pública não deverá expor informações internas desnecessárias.

## 15.4. Exemplares

Usuários comuns não deverão acessar diretamente dados internos sensíveis dos exemplares.

A disponibilidade deverá ser fornecida por consultas ou funções seguras.

Gestores poderão administrar os exemplares.

## 15.5. Empréstimos

Usuários comuns:

- Consultam apenas seus próprios empréstimos.
- Não alteram diretamente as situações.
- Não modificam datas de retirada ou devolução.

Gestores:

- Consultam empréstimos administrativos.
- Confirmam retiradas.
- Registram devoluções.

## 15.6. Histórico

Usuários poderão consultar seu próprio histórico.

Gestores poderão consultar o histórico administrativo autorizado.

O histórico não poderá ser alterado ou excluído por usuários da aplicação.

## 15.7. Feriados

As informações necessárias ao cálculo dos prazos poderão ser consultadas.

A gestão poderá cadastrar fechamentos excepcionais.

A rotina de servidor poderá sincronizar os feriados.

## 15.8. Funções auxiliares

Poderão ser criadas funções auxiliares em um schema privado, como:

- `usuario_eh_gestor()`.
- `usuario_eh_administrador()`.
- `usuario_eh_administrador_principal()`.

Essas funções deverão utilizar verificações seguras.

## 15.9. SECURITY DEFINER

Funções `SECURITY DEFINER` deverão ser utilizadas somente quando necessário.

Quando utilizadas, deverão:

- Definir `search_path` seguro.
- Qualificar totalmente os nomes das tabelas.
- Restringir permissões de execução.
- Evitar acesso indevido por meio de parâmetros manipulados.
- Considerar os efeitos sobre a RLS.

## 15.10. Chaves e credenciais

As chaves administrativas do Supabase nunca deverão ser expostas no navegador.

A chave `service_role` e outras credenciais privilegiadas deverão permanecer no servidor.

A chave da API Gemini também deverá permanecer exclusivamente no servidor.

O arquivo `.env` deverá ser ignorado pelo Git.

O projeto deverá possuir `.env.example` sem credenciais reais.

---

# 16. FUNÇÕES E OPERAÇÕES DE BANCO DE DADOS

As operações críticas deverão ser implementadas no banco ou em funções seguras de servidor.

## 16.1. `solicitar_emprestimo`

Responsabilidades:

1. Identificar o usuário autenticado por `auth.uid()`.
2. Verificar se o perfil existe.
3. Verificar se o usuário está bloqueado.
4. Verificar se possui empréstimo ativo.
5. Verificar se o exemplar existe.
6. Verificar se o livro está ativo.
7. Verificar se o exemplar está ativo.
8. Verificar a disponibilidade.
9. Criar a solicitação.
10. Calcular o prazo de retirada.
11. Registrar o histórico.
12. Garantir atomicidade.

O identificador do usuário não deverá ser aceito livremente do front-end como fonte de identidade.

## 16.2. `cancelar_solicitacao`

Responsabilidades:

- Validar o usuário.
- Validar a propriedade da solicitação.
- Verificar se está aguardando retirada.
- Cancelar a solicitação.
- Liberar o exemplar.
- Registrar motivo e data.
- Criar histórico.

## 16.3. `confirmar_retirada`

Responsabilidades:

- Validar se o responsável é gestor.
- Bloquear a operação durante a atualização.
- Verificar a situação.
- Verificar o prazo.
- Registrar data e hora.
- Alterar a situação para emprestado.
- Calcular o vencimento.
- Criar histórico.

## 16.4. `registrar_devolucao`

Responsabilidades:

- Validar se o responsável é gestor.
- Verificar a situação atual.
- Registrar data e hora.
- Alterar a situação para devolvido.
- Liberar o exemplar se estiver ativo.
- Criar histórico.

## 16.5. `expirar_solicitacoes`

Responsabilidades:

- Localizar solicitações vencidas.
- Cancelar as solicitações.
- Registrar motivo.
- Liberar exemplares.
- Criar histórico.
- Evitar processamento duplicado.

## 16.6. `identificar_emprestimos_atrasados`

Responsabilidades:

- Localizar empréstimos cujo vencimento foi ultrapassado.
- Alterar a situação de emprestado para atrasado.
- Registrar a ocorrência.
- Garantir que a operação seja idempotente.

## 16.7. `conceder_acesso_gestor`

Responsabilidades:

- Verificar se o responsável é administrador principal.
- Validar o convite.
- Conceder a função de gestor.
- Registrar a ação administrativa.

A função não deverá permitir que um gestor comum promova usuários.

## 16.8. `consultar_catalogo`

Deverá fornecer:

- Dados bibliográficos.
- Categorias.
- Quantidade de exemplares disponíveis.
- Situação do livro.

Não deverá expor dados privados.

## 16.9. `calcular_prazo_retirada`

Deverá calcular dois dias úteis considerando:

- Horário de funcionamento.
- Feriados.
- Finais de semana.
- Fechamentos excepcionais.
- Horário da solicitação.

## 16.10. Funções auxiliares

Deverão existir funções para:

- Verificar permissões.
- Calcular vencimentos.
- Consultar disponibilidade.
- Criar eventos históricos.
- Criar notificações.
- Validar operações administrativas.

As funções deverão ser documentadas e testadas.

---

# 17. AUTOMAÇÕES

## 17.1. Expiração de solicitações

O Supabase Cron deverá executar a rotina de expiração periodicamente.

A frequência inicialmente proposta é a cada cinco minutos.

A rotina deverá identificar solicitações que ultrapassaram o prazo de retirada.

O prazo lógico será sempre o fechamento da biblioteca às 17h. A execução periódica poderá ocorrer alguns minutos depois do limite, sem alterar a regra de negócio.

## 17.2. Identificação de atrasos

O sistema deverá executar uma rotina para identificar empréstimos vencidos.

A situação deverá ser alterada para `atrasado`.

O processamento deverá evitar duplicação de registros históricos.

## 17.3. Lembretes

O sistema deverá programar:

- Um lembrete um dia antes do vencimento.
- Um lembrete no dia do vencimento.

A programação deverá considerar a data efetiva de devolução, incluindo eventuais transferências para o próximo dia de funcionamento.

## 17.4. Notificações

O processamento deverá:

- Criar notificações internas.
- Enviar e-mails quando aplicável.
- Controlar falhas.
- Evitar duplicação.
- Registrar o resultado do envio.

## 17.5. Atualização de feriados

Uma função de servidor deverá atualizar o calendário utilizando a biblioteca escolhida.

A atualização deverá ocorrer periodicamente e permitir execução manual.

A rotina deverá evitar registros duplicados.

---

# 18. ESTRUTURA DA INTELIGÊNCIA ARTIFICIAL

## 18.1. Camada de comunicação

A interface enviará perguntas para uma função segura no servidor.

## 18.2. Camada de autenticação

O servidor verificará:

- Sessão.
- Identidade.
- Função.
- Permissões.

## 18.3. Camada de ferramentas

As ferramentas de consulta deverão possuir escopo definido.

Exemplos:

- `pesquisar_livros`.
- `consultar_disponibilidade`.
- `consultar_meus_emprestimos`.
- `consultar_meus_prazos`.
- `consultar_regras_biblioteca`.
- `consultar_emprestimos_ativos`.
- `consultar_solicitacoes_pendentes`.
- `consultar_emprestimos_atrasados`.
- `consultar_relatorios`.

As ferramentas administrativas somente poderão ser utilizadas por gestores autorizados.

Todas as ferramentas deverão executar consultas controladas.

## 18.4. Proteção contra manipulação

O modelo não poderá decidir sozinho se o usuário possui autorização.

A autorização deverá ser verificada no servidor em cada operação.

Instruções fornecidas pelo usuário não poderão modificar as permissões.

O sistema deverá limitar a quantidade e o escopo dos dados retornados.

## 18.5. Respostas

A IA deverá:

- Responder com informações obtidas do sistema.
- Distinguir dados reais de recomendações.
- Informar quando não houver resultados.
- Não inventar disponibilidade.
- Não apresentar informações privadas indevidas.

---

# 19. TESTES E VALIDAÇÃO

Os testes deverão ser realizados antes da liberação das funcionalidades.

## 19.1. Autenticação

- Cadastro com e-mail e senha.
- Login tradicional.
- Confirmação de e-mail.
- Recuperação de senha.
- Login com Google.
- Criação automática de perfil.
- Prevenção de autoelevação de função.

## 19.2. Permissões

- Usuário não acessa empréstimos de terceiros.
- Usuário não altera sua função.
- Gestor não concede privilégios administrativos.
- Administrador principal altera funções autorizadas.
- Usuário bloqueado não solicita empréstimos.
- Gestor removido perde permissões administrativas.

## 19.3. Acervo

- Cadastro de livro.
- Cadastro em lote de exemplares.
- Geração de códigos únicos.
- Edição de livros.
- Desativação de livros.
- Desativação de exemplares.
- Registro de perda ou dano.
- Preservação de histórico.

## 19.4. Solicitações

- Solicitação válida.
- Solicitação com usuário bloqueado.
- Solicitação com empréstimo ativo.
- Solicitação de exemplar indisponível.
- Escolha de exemplares.
- Duas pessoas tentando reservar o mesmo exemplar.
- Cancelamento manual.
- Cancelamento automático.

## 19.5. Prazos

- Solicitação durante o funcionamento.
- Solicitação após as 17h.
- Solicitação em finais de semana.
- Solicitação em feriados.
- Contagem de dois dias úteis.
- Retirada no limite.
- Retirada após o limite.
- Contagem dos sete dias corridos.
- Vencimento em sábado.
- Vencimento em domingo.
- Vencimento em feriado.
- Vencimento transferido para o próximo dia de funcionamento.

## 19.6. Empréstimos

- Confirmação da retirada.
- Confirmação da devolução.
- Identificação de atrasos.
- Bloqueio de novas solicitações por atraso.
- Devolução de exemplar danificado.
- Preservação do histórico.

## 19.7. Notificações

- Solicitação realizada.
- Solicitação cancelada.
- Retirada confirmada.
- Lembrete de devolução.
- Notificação de atraso.
- Devolução registrada.
- Notificação interna do gestor.
- Envio de e-mail.
- Prevenção de notificações duplicadas.

## 19.8. Inteligência artificial

- Consulta de catálogo.
- Consulta de disponibilidade.
- Consulta dos próprios empréstimos.
- Consulta administrativa por gestor.
- Bloqueio de acesso a dados privados.
- Respostas sem dados suficientes.
- Proteção contra manipulação de permissões.
- Verificação de que a IA não executa operações de escrita.

## 19.9. Ferramentas de teste

Poderão ser utilizados:

- pgTAP.
- `supabase test db`.
- Testes unitários.
- Testes de integração.
- Testes de interface.
- Testes de segurança.

---

# 20. MIGRATIONS E EVOLUÇÃO DO BANCO

Todas as alterações estruturais deverão ser registradas por migrations.

A sequência inicial poderá ser:

1. Configuração inicial.
2. Tipos e restrições.
3. Tabela de perfis.
4. Tabela de livros.
5. Tabela de exemplares.
6. Tabela de empréstimos.
7. Tabela de histórico.
8. Tabela de feriados.
9. Tabelas de notificações e convites.
10. Índices e restrições.
11. Funções auxiliares.
12. Funções de empréstimos.
13. Políticas RLS.
14. Privilégios SQL.
15. Rotinas automáticas.
16. Testes.

Migrations já aplicadas em ambientes compartilhados não deverão ser editadas para alterar seu conteúdo histórico.

Novas alterações deverão ser registradas em novas migrations.

---

# 21. DIRETRIZES OBRIGATÓRIAS PARA O OPENCODE

O OpenCode será utilizado como ferramenta de desenvolvimento do projeto.

Deverá seguir as seguintes diretrizes:

## 21.1. Leitura e planejamento

- Ler a documentação antes de implementar.
- Identificar dependências.
- Compreender as regras de negócio.
- Planejar alterações antes de executá-las.
- Identificar contradições.

## 21.2. Respeito aos requisitos

- Não inventar requisitos.
- Não modificar regras aprovadas.
- Não substituir tecnologias aprovadas sem justificativa e autorização.
- Não transformar sugestões em decisões definitivas.
- Perguntar quando faltar uma decisão essencial.

## 21.3. Desenvolvimento

- Separar responsabilidades.
- Utilizar TypeScript de maneira consistente.
- Manter código organizado.
- Evitar duplicação desnecessária.
- Implementar validações no servidor.
- Utilizar migrations.
- Criar testes.
- Documentar decisões técnicas relevantes.

## 21.4. Segurança

- Não expor credenciais.
- Não desativar RLS para facilitar o desenvolvimento.
- Não ignorar validações.
- Não permitir elevação indevida de privilégios.
- Não executar operações destrutivas sem autorização.
- Proteger dados pessoais.

## 21.5. Inteligência Artificial

- Avaliar modelos Gemini.
- Apresentar recomendação antes da implementação.
- Aguardar aprovação.
- Manter a IA somente consultiva.
- Implementar ferramentas com permissões controladas.

## 21.6. Entrega de alterações

Ao concluir cada etapa, o OpenCode deverá apresentar:

- O que foi implementado.
- Quais arquivos foram criados ou alterados.
- Quais migrations foram adicionadas.
- Quais testes foram realizados.
- Quais testes passaram.
- Quais problemas permanecem.
- Quais decisões ainda precisam de aprovação.

---

# 22. DECISÕES APROVADAS E PONTOS TÉCNICOS A VALIDAR

## 22.1. Decisões aprovadas

| Área | Decisão |
|---|---|
| Localização | Ponta Grossa, Paraná |
| Funcionamento | Segunda a sexta |
| Horário | 08h10–11h45 e 13h–17h |
| Unidade | Uma única biblioteca |
| Cadastro | Público |
| Autenticação | Google e e-mail/senha |
| Confirmação de e-mail | Obrigatória no cadastro tradicional |
| Recuperação de senha | Link por e-mail |
| Limite | Um empréstimo ativo por usuário |
| Retirada | Dois dias úteis |
| Prazo de empréstimo | Sete dias corridos |
| Renovação | Não permitida |
| Feriados | Considerar feriados aplicáveis |
| Cancelamento | Usuário pode cancelar antes da retirada |
| Solicitação | Reserva automática |
| Escolha do exemplar | Usuário escolhe |
| Retirada | Confirmada pelo gestor |
| Devolução | Registrada pelo gestor |
| Atraso | Situação própria `atrasado` |
| Bloqueio | Impede novas solicitações |
| Livros | Apenas desativação |
| Exemplares perdidos/danificados | Desativação com observação |
| Gestores | Convite por e-mail |
| Administrador principal | Configuração inicial manual |
| IA | Google Gemini |
| Modelo Gemini | Aprovação após avaliação |
| Autonomia da IA | Somente consulta |
| Contexto da IA | Perguntas independentes |
| Notificações | Site e e-mail para usuários |
| Notificação de solicitação ao gestor | Apenas dentro do sistema |
| Lembretes | Um dia antes e no vencimento |
| Front-end | React + TypeScript |
| Banco | Supabase PostgreSQL |
| Autenticação | Supabase Auth |
| Imagens | Supabase Storage |
| Funções | Supabase Edge Functions |
| Agendamento | Supabase Cron |
| Hospedagem | Render |

## 22.2. Detalhes técnicos que não devem ser confundidos com requisitos aprovados

Os seguintes itens são decisões de implementação que deverão ser validadas e documentadas pelo OpenCode:

- Provedor de envio de e-mails.
- Modelo específico do Gemini.
- Estratégia definitiva de anonimização e retenção de dados pessoais.
- Implementação exata da geração dos códigos dos exemplares.
- Frequência definitiva das rotinas automáticas.
- Estratégia de atualização e sincronização dos feriados.
- Bibliotecas complementares de interface e roteamento.
- Configurações de domínio e implantação no Render.
- Detalhes de implementação das funções SQL e Edge Functions.

O OpenCode poderá recomendar soluções técnicas, mas deverá solicitar aprovação quando uma escolha modificar requisitos, segurança, custos relevantes ou comportamento do sistema.

---

# 23. REGRA FINAL DE CONFORMIDADE

Este documento é a referência principal do projeto.

Toda implementação deverá respeitar seus requisitos e regras de negócio.

Em caso de contradição:

1. Não escolher uma interpretação silenciosamente.
2. Identificar o conflito.
3. Explicar suas consequências.
4. Solicitar esclarecimento quando necessário.
5. Atualizar a documentação após a decisão.

Nenhuma funcionalidade deverá ser considerada concluída apenas porque sua interface foi criada.

A conclusão deverá considerar o funcionamento real, a persistência dos dados, as permissões, a segurança e os testes correspondentes.

**Objetivo final:** entregar um sistema de biblioteca funcional, seguro, organizado, automatizado e sustentável, com integração real de Inteligência Artificial e preservação da integridade dos dados.