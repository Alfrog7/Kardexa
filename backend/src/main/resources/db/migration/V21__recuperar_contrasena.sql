-- V21 · Recuperar contraseña por correo.
-- Solo se guarda el hash (SHA-256) del enlace enviado: quien lea la base no puede usarlo. Cada enlace sirve una
-- vez y vence a los 30 minutos (lo decide la aplicación).

CREATE TABLE password_reset_token (
    token_hash char(64)    PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    used_at    timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ix_password_reset_user ON password_reset_token (user_id);

COMMENT ON TABLE password_reset_token IS 'Enlaces de recuperación de contraseña: hash, vencimiento y uso único';
