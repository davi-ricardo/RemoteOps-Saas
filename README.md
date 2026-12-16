# RemoteOps SaaS - Painel de Gerenciamento Centralizado

Este projeto é um painel de gerenciamento SaaS completo para servidores **RustDesk**. Ele permite centralizar o controle de seus servidores de conexão (HBBS/HBBR), gerenciar dispositivos, grupos, usuários, relatórios e tipos de serviço, tudo em uma interface amigável.

## 🚀 Funcionalidades e Como Utilizar

O painel é uma ferramenta completa de gestão de suporte e infraestrutura. Abaixo estão as funções disponíveis:

### 📱 1. Gerenciamento de Dispositivos (Livro de Endereços)
- **O que faz**: Lista todos os computadores que utilizam o seu servidor RustDesk.
- **Recursos**:
  - IDs aparecem automaticamente ao configurar o RustDesk Client com sua API
  - Atribuição de apelidos amigáveis (ex: "PC Financeiro 01")
  - Status em tempo real (Online/Offline) com indicadores coloridos
  - Filtro por grupos/departamentos

### 🏢 2. Grupos por Departamento
- **O que faz**: Organiza os dispositivos por setores da empresa (RH, TI, Vendas, etc.).
- **Recursos**:
  - Criação e gerenciamento de grupos
  - Vinculação de dispositivos a grupos
  - Botão "Ver IDs" para filtrar rapidamente dispositivos de um grupo
  - Filtro por grupo na lista de dispositivos

### 📜 3. Relatórios de Conexão (Auditoria)
- **O que faz**: Registra o histórico de quem acessou qual máquina e por quanto tempo.
- **Recursos**:
  - Logs de conexões iniciadas e finalizadas
  - Identificação automática de técnico (origem) e cliente (destino)
  - Classificação de logs por **Tipos de Serviço**
  - **Exportação para Excel (XLSX)** por mês/ano
  - Útil para auditoria de segurança e controle de produtividade

### 🏷️ 4. Tipos de Serviço
- **O que faz**: Cria categorias para classificar os atendimentos (ex: Problema na impressora, Instalação de software).
- **Recursos**:
  - Criação, edição e exclusão de categorias
  - Vinculação de categorias aos logs de conexão
  - Apenas administradores podem gerenciar tipos de serviço

### 👥 5. Gerenciamento de Usuários
- **O que faz**: Controla quem tem permissão para acessar o painel administrativo.
- **Recursos**:
  - Criação de contas para técnicos
  - Níveis de acesso: **Admin** (acesso total) ou **User** (acesso limitado)
  - Login tanto por **Nome de Usuário** quanto por **E-mail**
  - Ativação/desativação de usuários

### 🔗 6. Sincronização Nativa com RustDesk App
- **O que faz**: Alimenta o "Address Book" do próprio aplicativo RustDesk.
- **Como usar**:
  - Ao logar no RustDesk Client com as credenciais do painel, os contatos aparecem automaticamente na lista do app

## 🛠️ Tecnologias Utilizadas

| Camada | Tecnologias |
|--------|--------------|
| Frontend | React, Axios, Vite, Nginx |
| Backend | Node.js, Express, JWT, bcryptjs, Helmet, ExcelJS |
| Banco de Dados | PostgreSQL 16 |
| Infraestrutura | Docker, Docker Compose, K3s |
| Servidor RustDesk | HBBS/HBBR (`rustdesk/rustdesk-server:1.1.14`) |

## 📋 Pré-requisitos

Antes de começar, você precisará ter instalado:
- [Docker](https://www.docker.com/)
- [Docker Compose](https://docs.docker.com/compose/)
- [Git](https://git-scm.com/)

## ⚙️ Configuração e Instalação

### 💻 Local (Desenvolvimento)
1. **Clone o repositório:**
   ```bash
   git clone https://github.com/davi-ricardo/rustdesk-saas.git
   cd rustdesk-saas
   ```

2. **Configure o arquivo `.env`:**
   ```bash
   cp .env.example .env
   ```
   Preencha todas as variáveis obrigatórias (`POSTGRES_PASSWORD`, `JWT_SECRET`, `RUSTDESK_INGEST_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGIN`, `RUSTDESK_SERVER_HOST`).

3. **Suba os containers:**
   ```bash
   docker compose up -d --build
   ```

### ☁️ Produção (VPS / Docker Compose ou K3s)
Projeto preparado para implantação atrás de proxy reverso HTTPS (Nginx/Traefik/Caddy).

1. **Configuração de Firewall (somente portas necessárias):**
   - **443 (TCP)**: Painel Web + proxy `/api/` via HTTPS (apontando para `127.0.0.1:8080` no Compose ou `127.0.0.1:30080` no K3s)
   - **21115-21119 (TCP/UDP)**: Protocolos nativos do RustDesk (HBBS/HBBR)
   - As portas do **PostgreSQL (`5432`)** e da **API (`3000`)** permanecem internas e não devem ser expostas na internet.

   *Comando rápido (UFW):*
   ```bash
   ufw allow 443/tcp && ufw allow 21115:21119/tcp && ufw allow 21116/udp
   ```

2. **Deploy com Docker Compose:**
   ```bash
   cp .env.example .env
   # Edite o .env com segredos fortes e seu domínio
   docker compose up -d --build
   ```

3. **Deploy com K3s (`deploy/k3s/`):**
   ```bash
   cp deploy/k3s/01-secrets.example.yaml deploy/k3s/01-secrets.yaml
   # Edite deploy/k3s/01-secrets.yaml com segredos reais
   kubectl apply -f deploy/k3s/
   ```

## 🔐 Segurança e Acesso

Configure as variáveis obrigatórias no `.env` (Compose) ou no `Secret` `remoteops-secrets` (K3s):

- `JWT_SECRET`: Segredo para assinatura de tokens JWT (mínimo 32 caracteres)
- `RUSTDESK_INGEST_SECRET`: Segredo compartilhado (`x-ingest-secret`) para rotas de ingestão/auditoria (mínimo 24 caracteres)
- `ADMIN_EMAIL`: E-mail do administrador inicial criado na primeira inicialização
- `ADMIN_PASSWORD`: Senha forte do administrador inicial (mínimo 10 caracteres; sincronizada apenas na criação inicial com `ON CONFLICT DO NOTHING`)
- `CORS_ORIGIN`: Origem(ns) permitidas separadas por vírgula (ex.: `https://rustdesk.seudominio.com.br`)

## 🖥️ Como Acessar

Após o deploy e configuração do proxy reverso HTTPS:
- **Painel Administrativo**: `https://seu-dominio` (servido internamente na porta `8080` no Compose ou NodePort `30080` no K3s, com proxy `/api/` interno para `http://api:3000`)

### Credenciais Iniciais:
- **Usuário/E-mail**: Valor definido em `ADMIN_EMAIL` (ou `administrador`)
- **Senha**: Valor definido em `ADMIN_PASSWORD` no `.env` / `Secret`

## 🔌 Configurando o RustDesk Client

Para que os dispositivos apareçam no painel:
1. Abra o RustDesk Client
2. Vá em **Configurações > Rede**
3. Preencha:
   - **ID Server**: Domínio/IP do seu servidor (`RUSTDESK_SERVER_HOST`)
   - **Relay Server**: Domínio/IP do seu servidor (`RUSTDESK_SERVER_HOST`)
   - **Key**: Chave pública (disponível no painel para usuários autenticados)
   - **API Server**: `https://seu-dominio` (o tráfego `/api/*` é roteado via proxy reverso para a API interna)

## 📂 Estrutura do Projeto

```text
rustdesk-saas/
├── api/                  # Backend Node.js (Express + PostgreSQL)
│   ├── src/
│   │   ├── controllers/  # Lógica de negócio
│   │   ├── middleware/   # Autenticação JWT
│   │   ├── routes/       # Definição de rotas
│   │   ├── db.js         # Conexão com PostgreSQL
│   │   └── index.js      # Arquivo principal do servidor
│   ├── Dockerfile
│   └── package.json
├── frontend/             # Frontend React (Vite)
│   ├── src/
│   │   ├── services/     # Cliente HTTP (Axios)
│   │   ├── App.jsx       # Interface principal
│   │   └── main.jsx
│   ├── Dockerfile
│   └── package.json
├── data/                 # Dados e chaves do RustDesk
├── pgdata/               # Dados persistentes do PostgreSQL
├── DOCUMENTACAO.md       # Documentação completa do código
└── docker-compose.yml    # Orquestração Docker
```

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

---
Desenvolvido por [Davi Ricardo](https://github.com/davi-ricardo)
