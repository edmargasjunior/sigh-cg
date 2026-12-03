-- SIGH-CG — Schema PostgreSQL (sistema oficial). Valores monetários em centavos.
CREATE TABLE IF NOT EXISTS leitos (
  id TEXT PRIMARY KEY, ala TEXT NOT NULL, quarto TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'livre' CHECK (status IN ('livre','limpeza','ocupado-academico','ocupado-turista','manutencao'))
);
CREATE TABLE IF NOT EXISTS ingressos (
  protocolo TEXT PRIMARY KEY, nome TEXT NOT NULL, data_visita DATE NOT NULL,
  turno TEXT NOT NULL CHECK (turno IN ('manha','tarde')),
  tipo TEXT NOT NULL, valor_centavos INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'emitido', criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vouchers (
  protocolo TEXT PRIMARY KEY, nome TEXT NOT NULL, perfil TEXT NOT NULL,
  leito_id TEXT REFERENCES leitos(id), checkin_previsto DATE, checkout_previsto DATE,
  valor_centavos INT NOT NULL DEFAULT 0, scdp TEXT, status TEXT NOT NULL DEFAULT 'emitido',
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS eventos_externos (
  protocolo TEXT PRIMARY KEY, razao_social TEXT NOT NULL, cnpj TEXT NOT NULL,
  espaco TEXT NOT NULL, data_evento DATE NOT NULL, publico_estimado INT,
  status TEXT NOT NULL DEFAULT 'em-analise', vistoria JSONB DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS movimentacoes (  -- portaria/governança: check-in/out, chaves, enxoval
  id BIGSERIAL PRIMARY KEY, protocolo TEXT NOT NULL, tipo TEXT NOT NULL,
  detalhe TEXT, criado_em TIMESTAMPTZ DEFAULT now()
);
