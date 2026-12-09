-- Tabela de utilizador único (configuração)
CREATE TABLE app_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  phone_number varchar(50),
  auth_username varchar(100) NOT NULL,
  auth_password_hash varchar(255) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Tabela de contadores
CREATE TABLE app_counters (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  messages_processed bigint NOT NULL DEFAULT 0,
  failure_reports bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Tabela de sessões
CREATE TABLE user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id integer NOT NULL DEFAULT 1,
  token_hash varchar(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX user_sessions_expires_idx ON user_sessions (expires_at);

-- Tabela de operações de integração (protocolo Android)
CREATE TABLE integration_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status varchar(24) NOT NULL DEFAULT 'WAITING_STAGE_1' CHECK (status IN ('WAITING_STAGE_1', 'WAITING_STAGE_2', 'WAITING_STAGE_3', 'WAITING_DELIVERY', 'COMPLETED', 'FAILED')),
  delivery_stage varchar(40),
  delivery_status varchar(20) NOT NULL DEFAULT 'ASSOCIATED' CHECK (delivery_status IN ('ASSOCIATED', 'PENDING', 'QUEUED', 'CLAIMED', 'RECEIVED', 'RETRYING', 'COMPLETED', 'FAILED')),
  operational_data jsonb,
  operational_data_fingerprint bytea,
  delivery_phone varchar(50),
  operational_data_deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX integration_operations_created_idx ON integration_operations (created_at DESC);
CREATE INDEX integration_operations_status_idx ON integration_operations (status);

-- Tabela de requests para idempotência
CREATE TABLE integration_operation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES integration_operations(id) ON DELETE CASCADE,
  stage varchar(8) NOT NULL CHECK (stage IN ('STAGE_1', 'STAGE_2', 'STAGE_3')),
  idempotency_key varchar(128) NOT NULL,
  payload_fingerprint bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (stage, idempotency_key)
);

-- Tabela de eventos
CREATE TABLE integration_operation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES integration_operations(id) ON DELETE CASCADE,
  stage varchar(40) NOT NULL CHECK (stage IN ('STAGE_1', 'STAGE_2', 'STAGE_3', 'OPERATION', 'OPERATION_STAGE_N_S', 'OPERATION_STAGE_O1', 'OPERATION_STAGE_O2', 'OPERATION_ACCOUNT_PHONE')),
  event_type varchar(40) NOT NULL,
  from_status varchar(24),
  to_status varchar(24),
  reason_code varchar(80),
  task_id varchar(160),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX integration_operation_events_operation_idx ON integration_operation_events (operation_id, created_at ASC);

-- Tabela de tentativas
CREATE TABLE integration_operation_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES integration_operations(id) ON DELETE CASCADE,
  stage varchar(40) NOT NULL CHECK (stage IN ('STAGE_1', 'STAGE_2', 'STAGE_3', 'OPERATION_STAGE_N_S', 'OPERATION_STAGE_O1', 'OPERATION_STAGE_O2', 'OPERATION_ACCOUNT_PHONE')),
  attempt_number integer NOT NULL CHECK (attempt_number >= 1),
  outcome varchar(24) NOT NULL,
  failure_class varchar(24),
  reason_code varchar(80),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (operation_id, stage, attempt_number)
);

-- Tabela de deliveries
CREATE TABLE integration_operation_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES integration_operations(id) ON DELETE CASCADE,
  device_id uuid NOT NULL,
  task_id varchar(160) NOT NULL UNIQUE,
  task_type varchar(40) NOT NULL CHECK (task_type IN ('OPERATION_STAGE_N_S', 'OPERATION_STAGE_O1', 'OPERATION_STAGE_O2', 'OPERATION_ACCOUNT_PHONE')),
  status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'QUEUED', 'CLAIMED', 'RECEIVED', 'RETRYING', 'COMPLETED', 'FAILED')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  active_lease_id varchar(64),
  created_at timestamptz NOT NULL DEFAULT now(),
  queued_at timestamptz,
  claimed_at timestamptz,
  received_at timestamptz,
  completed_at timestamptz,
  failed_at timestamptz,
  last_error_code varchar(80),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (operation_id, task_type)
);

CREATE INDEX integration_operation_deliveries_operation_idx ON integration_operation_deliveries (operation_id, created_at ASC);
CREATE INDEX integration_operation_deliveries_device_status_idx ON integration_operation_deliveries (device_id, status);

-- Tabela de outbox
CREATE TABLE integration_delivery_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES integration_operations(id) ON DELETE CASCADE,
  delivery_id uuid NOT NULL REFERENCES integration_operation_deliveries(id) ON DELETE CASCADE,
  device_id uuid NOT NULL,
  task_id varchar(160) NOT NULL UNIQUE,
  task_type varchar(40) NOT NULL CHECK (task_type IN ('OPERATION_STAGE_N_S', 'OPERATION_STAGE_O1', 'OPERATION_STAGE_O2', 'OPERATION_ACCOUNT_PHONE')),
  payload jsonb,
  status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DISPATCHED', 'CANCELLED')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error varchar(200),
  dispatched_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX integration_delivery_outbox_pending_idx ON integration_delivery_outbox (next_attempt_at ASC, created_at ASC) WHERE status = 'PENDING';
CREATE INDEX integration_delivery_outbox_operation_idx ON integration_delivery_outbox (operation_id);

-- Tabela de relatórios de falha do Android
CREATE TABLE failure_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid REFERENCES integration_operations(id) ON DELETE SET NULL,
  device_id uuid NOT NULL,
  task_id varchar(160),
  task_type varchar(40),
  error_code varchar(80),
  error_message text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed boolean NOT NULL DEFAULT false,
  report_fingerprint bytea NOT NULL
);

CREATE UNIQUE INDEX failure_reports_fingerprint_idx ON failure_reports (report_fingerprint);

-- Trigger para updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

CREATE TRIGGER app_config_set_updated_at BEFORE UPDATE ON app_config FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER app_counters_set_updated_at BEFORE UPDATE ON app_counters FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER integration_operations_set_updated_at BEFORE UPDATE ON integration_operations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER integration_operation_deliveries_set_updated_at BEFORE UPDATE ON integration_operation_deliveries FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER integration_delivery_outbox_set_updated_at BEFORE UPDATE ON integration_delivery_outbox FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Inserir configuração inicial (credenciais serão inicializadas via bootstrap no arranque)
INSERT INTO app_config (auth_username, auth_password_hash) VALUES ('admin', '$2a$10$dummyhash') ON CONFLICT (id) DO NOTHING;
INSERT INTO app_counters DEFAULT VALUES ON CONFLICT (id) DO NOTHING;