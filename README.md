# VALT — Centro de Estudos

O VALT é um espaço pessoal para organizar tudo o que estou aprendendo. Nele posso guardar códigos, anotações, exercícios, tutoriais, referências e ideias de projetos.

Criei o projeto porque meus materiais de estudo ficavam espalhados em arquivos e anotações. A primeira versão era apenas um lugar para salvar snippets de código. Depois, transformei a ideia em uma biblioteca mais completa, com acompanhamento de progresso e revisões.

**Acesso ao projeto:** https://valt-pearl.vercel.app

## O que eu fiz no projeto

Desenvolvi a interface e a lógica do frontend com HTML, CSS e JavaScript. Usei o Supabase para autenticação, armazenamento dos materiais e separação dos dados de cada usuário.

No sistema é possível:

- criar uma conta e entrar com e-mail e senha;
- recuperar a senha por e-mail;
- cadastrar códigos, anotações, exercícios, referências e tutoriais;
- organizar os materiais por tema, categoria, tecnologia e tags;
- registrar objetivo, explicação, exemplos, fontes e anotações;
- informar nível, prioridade e tempo estimado de estudo;
- acompanhar o progresso de cada conteúdo;
- marcar um material como não iniciado, estudando, revisando ou dominado;
- programar a próxima revisão;
- iniciar uma sessão rápida de revisão;
- pesquisar e ordenar os materiais;
- filtrar por tema, favoritos, revisões e conteúdos dominados;
- arquivar um material sem apagá-lo;
- usar o sistema em computador ou celular.

## Tecnologias utilizadas

- HTML
- CSS
- JavaScript
- Supabase
- PostgreSQL
- Vercel

O frontend foi feito sem framework. A ideia foi praticar JavaScript puro, manipulação do DOM, formulários, filtros e comunicação com banco de dados.

## Como os dados são protegidos

Cada material possui o identificador do usuário que o criou. As políticas de acesso do Supabase permitem que uma pessoa consulte e altere apenas os próprios registros.

A chave utilizada no navegador é a chave pública do Supabase. Chaves administrativas não ficam no projeto.

## O que aprendi

Este projeto me ajudou a praticar autenticação, operações de cadastro, leitura, edição e exclusão, filtros, pesquisa e políticas de acesso no banco.

Também aprendi que um projeto pode mudar bastante durante o desenvolvimento. O VALT começou como um cofre de snippets e foi crescendo até virar um centro de estudos. Essa evolução exigiu mudanças na interface, no banco e na forma de organizar as informações.

## Próximos passos

- criar metas semanais de estudo;
- adicionar anexos e imagens aos materiais;
- criar flashcards;
- melhorar a sessão de revisão;
- adicionar testes automatizados;
- continuar separando o JavaScript em módulos menores.

## Observação

O projeto foi criado para estudo e uso pessoal. Ele continua em desenvolvimento conforme aprendo novas tecnologias e encontro formas melhores de organizar meu conhecimento.
