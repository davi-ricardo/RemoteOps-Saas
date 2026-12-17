# RemoteOps SaaS

**Plataforma corporativa de gestão operacional, inventário e auditoria de suporte remoto**, construída sobre o ecossistema RustDesk self-hosted — com **soberania total dos dados** e **zero dependência de nuvem de terceiros**.

![License](https://img.shields.io/badge/licen%C3%A7a-MIT-green)
![Backend](https://img.shields.io/badge/backend-Node.js%20%2B%20Express-339933)
![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Tailwind-61DAFB)
![Database](https://img.shields.io/badge/database-PostgreSQL%2016-4169E1)
![Deploy](https://img.shields.io/badge/deploy-K3s%20%7C%20Docker-326CE5)
![RustDesk](https://img.shields.io/badge/rustdesk--server-1.1.14-blue)

## 🎯 Proposta de Valor

O **RemoteOps SaaS** é a camada de governança que faltava no seu RustDesk self-hosted: transforma conexões remotas dispersas em um ativo **gerenciável, auditável e mensurável** — feito para empresas, equipes de TI, MSPs e gestores que precisam de **controle, conformidade e SLA**.

### Problemas corporativos que resolvemos

| Dor corporativa | Como o RemoteOps resolve |
|---|---|
| Falta de rastreabilidade das conexões remotas | Registro completo de cada sessão (origem, destino, duração e eventos) + ingestão do `hbbr`. |
| Ativos desorganizados por setor/cliente | Inventário automático por telemetria e agrupamento por departamentos/clientes. |
| Dificuldade de gestão de técnicos | RBAC (Admin/User), JWT, rate limiting e administração central de acessos. |
| Ausência de relatórios gerenciais para SLA | Painel de conexões, filtros avançados e exportação compatível com Excel/CSV. |
| Dependência de nuvem de terceiros | Deploy self-hosted em K3s/Docker, com os dados 100% sob seu controle. |

## 🧩 Módulos e Diferenciais

### 📡 Inventário Automático e Livro de Endereços
- **Benefício de negócio:** visão única e sempre atualizada de todos os ativos, sem planilhas manuais.
- **Capacidade técnica:** descoberta automática via telemetria do cliente (`POST /api/heartbeat` e `POST /api/sysinfo`), status **online/offline em tempo real**, apelidos customizados (`POST /api/alias`) e agrupamento por departamento/cliente (`/api/groups`).

### 📜 Auditoria e Rastreabilidade de Sessões
- **Benefício de negócio:** conformidade e SLA com histórico de quem acessou o quê, quando e por quanto tempo.
- **Capacidade técnica:** registro de conexões (origem, destino, duração, eventos e ingestão do `hbbr` via `POST /api/ingest/hbbr`), painel de conexões (`GET /api/reports`) com filtros por período/categoria/texto e **exportação de relatórios em CSV** (`GET /api/reports/export/xls`), em UTF-8 com BOM e separador `;` (abre direto no Excel).

### 🔐 Gestão Operacional e Controle de Acesso (RBAC)
- **Benefício de negócio:** acesso controlado por perfil, com governança de técnicos e tipos de serviço.
- **Capacidade técnica:** administração de usuários (`/api/users`), grupos (`/api/groups`) e tipos de serviço (`/api/service-categories`); autenticação **JWT**, rate limiting no login, middlewares `authenticate`/`adminOnly` e validação estrita de payloads com **Zod v4**.

### 🏗️ Infraestrutura Resiliente e Self-Hosted
- **Benefício de negócio:** soberania total dos dados, sem lock-in de nuvem de terceiros.
- **Capacidade técnica:** deploy pronto para **Kubernetes (K3s)** e **Docker Compose**, com **backup diário automatizado** do PostgreSQL (`CronJob`) e sondas de liveness/readiness.

## 🏛️ Arquitetura e Stack Tecnológica

```text
        ┌──────────────────────────────────────────────────────────────────┐
        │                        Cluster K3s (VPS Linux)                   │
        │                                                                  │
 Client ─┤  ┌───────────────┐        ┌───────────────┐                    │
 RustDesk│  │ RustDesk Srv  │        │   Frontend    │  NodePort 30080    │
  (hbbs/ ├─▶│ hbbs / hbbr   │        │ Nginx + React │──────────────▶ 🌐   │
   hbbr)│  │  1.1.14       │        │  + Tailwind   │                    │
        │  └──────┬────────┘        └───────┬───────┘                    │
        │         │ heartbeat/sysinfo       │ proxy /api/                │
        │         ▼                         ▼                            │
        │  ┌───────────────────────────────────────┐                     │
        │  │        API  (Node.js + Express)       │  ClusterIP 3000     │
        │  │       Zod v4 · JWT · Helmet · RBAC    │                     │
        │  └───────────────────┬───────────────────┘                     │
        │                      │ SQL                                     │
        │                      ▼                                         │
        │            ┌─────────────────────┐                             │
        │            │  PostgreSQL 16      │  ClusterIP 5432 (interna)   │
        │            │  + Backup CronJob   │                             │
        │            └─────────────────────┘                             │
        └──────────────────────────────────────────────────────────────────┘
```

| Camada | Tecnologias |
|--------|-------------|
| **Frontend** | React 18, React Router 7, TailwindCSS, Vite 5, Axios, Nginx |
| **Backend** | Node.js 20, Express 4, JWT (`jsonwebtoken`), bcryptjs, Helmet, express-rate-limit |
| **Validação** | Zod v4 (schemas de heartbeat, sysinfo, eventos de conexão e ingestão `hbbr`) |
| **Banco de Dados** | PostgreSQL 16 (`postgres:16-alpine`) |
| **Servidor RustDesk** | hbbs / hbbr (`rustdesk/rustdesk-server:1.1.14`) |
| **Infraestrutura** | Docker Compose e Kubernetes (K3s) |

### 🔥 Portas de Rede (Firewall da VPS)

| Porta | Protocolo | Serviço | Exposição |
|-------|-----------|---------|-----------|
| `21115` | TCP | hbbs (NAT test) | Pública |
| `21116` | TCP | hbbs (ID / sinalização) | Pública |
| `21116` | UDP | hbbs (ID / sinalização) | Pública |
| `21117` | TCP | hbbr (Relay) | Pública |
| `21118` | TCP | hbbs (WebSocket) | Pública |
| `21119` | TCP | hbbr (WebSocket) | Pública |
| `30080` | TCP | Painel Web (NodePort do Frontend) | Pública |
| `443` | TCP | HTTPS via proxy reverso | Pública |
| `5432` | TCP | PostgreSQL | **Interna** (ClusterIP) |
| `3000` | TCP | API | **Interna** (ClusterIP) |

*Comando rápido (UFW):*
```bash
ufw allow 21115:21119/tcp && ufw allow 21116/udp && ufw allow 30080/tcp && ufw allow 443/tcp
```

## 📋 Pré-requisitos

- **VPS Linux** limpa (Ubuntu/Debian recomendado) com IP público ou domínio
- **[K3s](https://docs.k3s.io/)** instalado (`curl -sfL https://get.k3s.io | sh -`)
- **[Docker](https://www.docker.com/)** (para o build local das imagens)
- **[Git](https://git-scm.com/)**
- `kubectl` configurado (o K3s já disponibiliza o `k3s kubectl`)

## 🚀 Guia de Implantação em Produção (K3s)

Passo a passo exato e reproduzível para subir o RemoteOps SaaS em uma VPS Linux limpa.

### 1. Clonar o repositório

```bash
git clone https://github.com/davi-ricardo/RemoteOps-Saas.git
cd RemoteOps-Saas
```

### 2. Configurar os segredos do cluster

O K3s lê todas as credenciais de um único `Secret` chamado `remoteops-secrets`. Crie-o a partir do exemplo e **preencha todos os valores**:

```bash
cp deploy/k3s/01-secrets.example.yaml deploy/k3s/01-secrets.yaml
# Edite deploy/k3s/01-secrets.yaml com segredos fortes e o seu domínio real
```

> ⚠️ **Atenção:** `deploy/k3s/01-secrets.yaml` está no `.gitignore` e **nunca deve ser commitado**. Apenas o `01-secrets.example.yaml` é versionado.

| Chave | Descrição | Regra |
|-------|-----------|-------|
| `POSTGRES_DB` | Nome do banco de dados | Livre (ex.: `rustdesk`) |
| `POSTGRES_USER` | Usuário do PostgreSQL | Livre (ex.: `rustdesk`) |
| `POSTGRES_PASSWORD` | Senha do PostgreSQL | Senha forte |
| `JWT_SECRET` | Assinatura dos tokens JWT | **mín. 32 caracteres** |
| `ADMIN_EMAIL` | E-mail do admin inicial | E-mail válido |
| `ADMIN_PASSWORD` | Senha do admin inicial | **mín. 10 caracteres** |
| `RUSTDESK_INGEST_SECRET` | Segredo de ingestão/auditoria (`x-ingest-secret`) | **mín. 24 caracteres** |
| `CORS_ORIGIN` | Origem(ns) permitidas (separadas por vírgula) | ex.: `https://rustdesk.seudominio.com.br` |

> O exemplo também inclui `DATABASE_URL`, `RUSTDESK_SERVER_HOST` e `RUSTDESK_PUBLIC_KEY`. O `DATABASE_URL` deve apontar para o serviço `rustdesk-postgres:5432`.

### 3. Build das imagens e importação no K3s

As imagens são construídas localmente e importadas **direto no containerd do K3s** (sem registry):

```bash
docker build -t rustdesk-saas-api:1.0.0 ./api
docker build -t rustdesk-saas-frontend:1.0.0 ./frontend

docker save rustdesk-saas-api:1.0.0 | k3s ctr images import -
docker save rustdesk-saas-frontend:1.0.0 | k3s ctr images import -
```

### 4. Aplicar os manifestos (em ordem)

```bash
kubectl apply -f deploy/k3s/01-secrets.yaml
kubectl apply -f deploy/k3s/02-postgres.yaml
kubectl apply -f deploy/k3s/03-rustdesk-server.yaml
kubectl apply -f deploy/k3s/04-api.yaml
kubectl apply -f deploy/k3s/05-frontend.yaml
kubectl apply -f deploy/k3s/06-postgres-backup-cronjob.yaml
```

Acompanhe a subida dos pods:

```bash
kubectl get pods -w
```

### 5. Backup Automático e Restauração do PostgreSQL

O manifesto `06-postgres-backup-cronjob.yaml` cria um **CronJob** que executa `pg_dump` de forma **diária às 03:00 (`America/Cuiaba`)**, gravando arquivos comprimidos em `/opt/backups/remoteops-postgres` no host, com **retenção de 14 dias** (backups mais antigos são removidos automaticamente).

**Disparar um backup manual imediato:**

```bash
kubectl create job --from=cronjob/postgres-backup postgres-backup-manual
kubectl logs -f job/postgres-backup-manual
```

**Restaurar um backup** (arquivo `remoteops_YYYY-MM-DD_HHMM.sql.gz`):

```bash
gunzip -c /opt/backups/remoteops-postgres/remoteops_2026-12-17_0300.sql.gz \
  | kubectl exec -i deploy/postgres -- psql -U rustdesk -d rustdesk
```

> Os dumps são gerados com `--clean --if-exists`, permitindo restauração segura sobre um banco existente.

## 🖥️ Como Acessar

- **Painel Administrativo:** `http://<IP_OU_DOMINIO_DA_VPS>:30080` (NodePort do Frontend no K3s)
- **Produção com HTTPS:** atrás de um proxy reverso apontando para `127.0.0.1:30080`

### Credenciais Iniciais

- **Usuário/E-mail:** valor definido em `ADMIN_EMAIL`
- **Senha:** valor definido em `ADMIN_PASSWORD`

> O usuário administrador é criado apenas na primeira inicialização (comportamento idempotente).

## 🐹 Configuração dos Clientes RustDesk (Onboarding de Máquinas)

### Obtendo a Public Key

A chave pública (`id_ed25519.pub`) pode ser obtida de duas formas:

1. **Pelo painel web:** na aba **Dispositivos**, no cartão de informações do servidor (campos ID Server / Relay Server / Key).
2. **Direto no pod do `hbbs`:**

```bash
kubectl exec deploy/hbbs -- cat /root/id_ed25519.pub
```

### Preenchendo o Cliente

No RustDesk Client, abra **Configurações → Rede → Servidor ID/Relay** e preencha os **4 campos**:

| Campo | Valor |
|-------|-------|
| **Servidor de ID** | `<IP_OU_DOMINIO_DA_VPS>` |
| **Servidor de Retransmissão (Relay)** | `<IP_OU_DOMINIO_DA_VPS>` |
| **Servidor da API** | `http://<IP_OU_DOMINIO_DA_VPS>:30080` |
| **Key** | `<CHAVE_PUBLICA_ED25519>` |

> ⚠️ O campo **Servidor da API** é **obrigatório** para o envio automático de `heartbeat` e `sysinfo` — sem ele, o dispositivo não aparece no inventário e a auditoria de sessões não é alimentada.

## 📂 Estrutura do Projeto

```text
RemoteOps-Saas/
├── api/                        # Backend Node.js (Express + PostgreSQL)
│   ├── migrations/             # Migrações SQL versionadas
│   ├── src/
│   │   ├── controllers/        # Regras de negócio
│   │   ├── middleware/         # Autenticação JWT / RBAC / ingestão
│   │   ├── routes/             # Definição das rotas da API
│   │   ├── services/           # Rotinas de manutenção
│   │   ├── validators/         # Schemas Zod v4
│   │   ├── db.js               # Conexão com PostgreSQL
│   │   └── index.js            # Bootstrap do servidor
│   ├── tests/                  # Testes de segurança
│   └── Dockerfile
├── frontend/                   # Frontend React (Vite + TailwindCSS)
│   ├── src/
│   │   ├── components/         # Tabelas, modais e cards
│   │   ├── contexts/           # Preferências, notificações e toasts
│   │   ├── layouts/            # Layout do dashboard
│   │   ├── pages/              # Dashboard, Dispositivos, Relatórios, etc.
│   │   └── services/           # Cliente HTTP (Axios)
│   ├── nginx.conf              # Servidor estático + proxy /api/
│   └── Dockerfile
├── deploy/k3s/                 # Manifestos Kubernetes (K3s)
│   ├── 01-secrets.example.yaml
│   ├── 02-postgres.yaml
│   ├── 03-rustdesk-server.yaml
│   ├── 04-api.yaml
│   ├── 05-frontend.yaml
│   └── 06-postgres-backup-cronjob.yaml
├── docker-compose.yml          # Orquestração Docker (alternativa ao K3s)
└── README.md
```

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

---
Desenvolvido por [Davi Ricardo](https://github.com/davi-ricardo)
