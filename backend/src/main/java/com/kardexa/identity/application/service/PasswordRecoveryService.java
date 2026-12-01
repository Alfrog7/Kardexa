package com.kardexa.identity.application.service;

import com.kardexa.identity.application.port.in.RecoverPasswordUseCase;
import com.kardexa.identity.application.port.out.PasswordHasher;
import com.kardexa.identity.application.port.out.PasswordResetNotifier;
import com.kardexa.identity.application.port.out.PasswordResetTokens;
import com.kardexa.identity.application.port.out.UserRepository;
import com.kardexa.identity.domain.exception.InvalidResetTokenException;
import com.kardexa.identity.domain.model.User;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Objects;

/** Recuperación de contraseña por correo. Java puro: se registra como bean en {@code IdentityConfig}. */
public class PasswordRecoveryService implements RecoverPasswordUseCase {

    /** Cuánto dura un enlace. */
    public static final Duration LINK_LIFETIME = Duration.ofMinutes(30);

    private static final int TOKEN_BYTES = 32;

    private final UserRepository users;
    private final PasswordHasher hasher;
    private final PasswordResetTokens tokens;
    private final PasswordResetNotifier notifier;
    private final Clock clock;
    private final String resetUrl;
    private final SecureRandom random = new SecureRandom();

    /** @param resetUrl dirección de la pantalla de restablecer, sin el token (se agrega como {@code ?token=}). */
    public PasswordRecoveryService(
            UserRepository users,
            PasswordHasher hasher,
            PasswordResetTokens tokens,
            PasswordResetNotifier notifier,
            Clock clock,
            String resetUrl) {
        this.users = Objects.requireNonNull(users);
        this.hasher = Objects.requireNonNull(hasher);
        this.tokens = Objects.requireNonNull(tokens);
        this.notifier = Objects.requireNonNull(notifier);
        this.clock = Objects.requireNonNull(clock);
        this.resetUrl = Objects.requireNonNull(resetUrl);
    }

    @Override
    public void requestReset(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        users.findByEmail(email.strip()).filter(User::isActive).ifPresent(user -> {
            byte[] raw = new byte[TOKEN_BYTES];
            random.nextBytes(raw);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
            tokens.issue(hash(token), user.id(), Instant.now(clock).plus(LINK_LIFETIME));
            notifier.send(user.email(), user.fullName(), resetUrl + "?token=" + token);
        });
    }

    @Override
    public void resetPassword(String token, String newPassword) {
        if (token == null || token.isBlank()) {
            throw new InvalidResetTokenException();
        }
        var userId = tokens.consume(hash(token.strip()), Instant.now(clock)).orElseThrow(InvalidResetTokenException::new);
        User user = users.findById(userId).filter(User::isActive).orElseThrow(InvalidResetTokenException::new);
        user.changePasswordHash(hasher.hash(newPassword));
        users.save(user);
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 no disponible", e);
        }
    }
}
