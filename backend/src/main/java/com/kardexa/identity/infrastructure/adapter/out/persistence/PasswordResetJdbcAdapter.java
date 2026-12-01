package com.kardexa.identity.infrastructure.adapter.out.persistence;

import com.kardexa.identity.application.port.out.PasswordResetTokens;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Guarda los enlaces de recuperación (solo su hash) y los gasta de forma atómica. */
@Component
class PasswordResetJdbcAdapter implements PasswordResetTokens {

    private final JdbcClient jdbc;

    PasswordResetJdbcAdapter(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void issue(String tokenHash, UUID userId, Instant expiresAt) {
        jdbc.sql("UPDATE password_reset_token SET used_at = now() WHERE user_id = :userId AND used_at IS NULL")
                .param("userId", userId)
                .update();
        jdbc.sql("INSERT INTO password_reset_token (token_hash, user_id, expires_at) VALUES (:hash, :userId, :expires)")
                .param("hash", tokenHash)
                .param("userId", userId)
                .param("expires", Timestamp.from(expiresAt))
                .update();
    }

    @Override
    @Transactional
    public Optional<UUID> consume(String tokenHash, Instant now) {
        return jdbc.sql("""
                UPDATE password_reset_token SET used_at = :now
                WHERE token_hash = :hash AND used_at IS NULL AND expires_at > :now
                RETURNING user_id""")
                .param("hash", tokenHash)
                .param("now", Timestamp.from(now))
                .query(UUID.class)
                .optional();
    }
}
