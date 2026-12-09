# Paynexa Simplificado

Versão minimalista do Paynexa focada exclusivamente na comunicação API ↔ Android Automate.

## Funcionalidades

- **Autenticação simples**: Um único utilizador configurado via variáveis de ambiente
- **Número de telefone**: Configuração de um número associado à conta
- **Dashboard**: Dois indicadores principais - mensagens processadas e relatórios de falha
- **Protocolo Android**: Preservação total do protocolo original (N/S → O1 → O2 → PHONE)

## Stack

- Node.js + Express
- PostgreSQL
- Redis/Valkey (fila de tarefas)
- Frontend: HTML, CSS, JavaScript vanilla

## Instalação

```bash
# Instalar dependências
npm install

# Configurar variáveis de ambiente
cp .env.example .env
# Editar .env com as suas configurações

# Executar migrações
npm run db:migrate

# Iniciar servidor
npm start
```

## Variáveis de Ambiente

| Variável | Descrição |
|----------|-----------|
| `NODE_ENV` | Ambiente (development/production) |
| `PORT` | Porta do servidor (padrão: 3000) |
| `AUTH_SECRET` | Segredo para sessões (mín. 32 chars em produção) |
| `DATABASE_URL` | URL de conexão PostgreSQL |
| `REDIS_URL` | URL de conexão Redis/Valkey |
| `APP_USERNAME` | Utilizador único da aplicação |
| `APP_PASSWORD` | Palavra-passe do utilizador |

## Endpoints API

### Autenticação
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Utilizador atual

### Operações de Integração (Protocolo Android)
- `POST /api/integration-operations` - Etapa 1 (N, S)
- `POST /api/integration-operations/:id/stage-2` - Etapa 2 (O1)
- `POST /api/integration-operations/:id/stage-3` - Etapa 3 (O2, PHONE)
- `GET /api/integration-operations/:id/status` - Estado da operação
- `GET /api/integration-operations` - Listar operações

### Dashboard
- `GET /api/dashboard` - Indicadores e configuração
- `POST /api/dashboard/phone` - Atualizar número de telefone

### Relatórios de Falha
- `POST /api/failure-reports` - Receber relatório do Android
- `GET /api/failure-reports` - Listar relatórios

## Protocolo de Comunicação

O fluxo mantém a sequência original:

1. **Etapa 1**: API recebe `N` e `S` → Persiste → Enfileira `OPERATION_STAGE_N_S` no Redis
2. **Android**: Processa `N/S` → Retorna `O1`
3. **Etapa 2**: API recebe `O1` → Valida predecessor → Enfileira `OPERATION_STAGE_O1`
4. **Android**: Processa `O1` → Retorna `O2`
5. **Etapa 3**: API recebe `O2` + `PHONE` → Valida predecessor → Enfileira `OPERATION_STAGE_O2` e `OPERATION_ACCOUNT_PHONE`
6. **Android**: Usa `PHONE` (número da conta) → Confirma entregas
7. **Conclusão**: Operação marcada como `COMPLETED`

## Testes

```bash
npm test
```

## Estrutura de Ficheiros

```
PAYNEXA2/
├── backend/
│   ├── src/
│   │   ├── config/         # Configurações (env, redis)
│   │   ├── controllers/    # Controladores da API
│   │   ├── db/             # Pool, migrações, transações
│   │   ├── domain/         # Contratos e validações
│   │   ├── middleware/     # Auth, error handling
│   │   ├── repositories/   # Acesso a dados
│   │   ├── routes/         # Rotas da API
│   │   ├── services/       # Lógica de negócio
│   │   ├── app.js          # App Express
│   │   └── server.js       # Entry point
├── database/
│   └── migrations/         # SQL migrations
├── frontend/
│   └── public/             # HTML, CSS, JS
├── package.json
├── .env.example
└── README.md
```

## Licença

Privado - Uso interno