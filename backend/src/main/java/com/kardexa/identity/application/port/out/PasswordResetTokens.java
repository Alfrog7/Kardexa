package com.kardexa.identity.application.port.out;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: los enlaces de recuperación emitidos. Solo se guarda el hash del enlace. */
public interface PasswordResetTokens {

    /** Guarda el enlace nuevo y deja sin efecto los anteriores de esa persona. */
    void issue(String tokenHash, UUID userId, Instant expiresAt);

    /** Gasta el enlace si existe, no se usó y no venció; devuelve a quién pertenece. */
    Optional<UUID> consume(String tokenHash, Instant now);
}
