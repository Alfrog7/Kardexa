package com.kardexa.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.kardexa.identity.application.port.out.PasswordHasher;
import com.kardexa.identity.application.port.out.PasswordResetNotifier;
import com.kardexa.identity.application.port.out.PasswordResetTokens;
import com.kardexa.identity.application.port.out.UserRepository;
import com.kardexa.identity.application.service.PasswordRecoveryService;
import com.kardexa.identity.domain.exception.InvalidResetTokenException;
import com.kardexa.identity.domain.model.Role;
import com.kardexa.identity.domain.model.User;
import com.kardexa.shared.application.PageQuery;
import com.kardexa.shared.application.ResultPage;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Recuperar contraseña (servicio)")
class PasswordRecoveryServiceTest {

    private final Map<UUID, User> stored = new HashMap<>();
    private final Map<String, Object[]> issued = new HashMap<>();
    private final List<String> links = new ArrayList<>();
    private Instant now = Instant.parse("2026-11-16T10:00:00Z");
    private PasswordRecoveryService service;
    private User ana;

    @BeforeEach
    void setUp() {
        ana = User.create("Ana Pérez", "ana@correo.com", "hash:vieja", Role.ADMIN);
        stored.put(ana.id(), ana);
        UserRepository users = new UserRepository() {
            public User save(User user) {
                stored.put(user.id(), user);
                return user;
            }

            public boolean existsAny() {
                return !stored.isEmpty();
            }

            public Optional<User> findById(UUID id) {
                return Optional.ofNullable(stored.get(id));
            }

            public Optional<User> findByEmail(String email) {
                return stored.values().stream().filter(u -> u.email().equalsIgnoreCase(email)).findFirst();
            }

            public boolean existsByEmail(String email) {
                return findByEmail(email).isPresent();
            }

            public long countActiveAdmins() {
                return 1;
            }

            public ResultPage<User> findAll(PageQuery page) {
                throw new UnsupportedOperationException();
            }
        };
        PasswordHasher hasher = new PasswordHasher() {
            public String hash(String raw) {
                return "hash:" + raw;
            }

            public boolean matches(String raw, String hash) {
                return hash.equals("hash:" + raw);
            }
        };
        PasswordResetTokens tokens = new PasswordResetTokens() {
            public void issue(String tokenHash, UUID userId, Instant expiresAt) {
                issued.put(tokenHash, new Object[] {userId, expiresAt, false});
            }

            public Optional<UUID> consume(String tokenHash, Instant at) {
                Object[] row = issued.get(tokenHash);
                if (row == null || (boolean) row[2] || !((Instant) row[1]).isAfter(at)) {
                    return Optional.empty();
                }
                row[2] = true;
                return Optional.of((UUID) row[0]);
            }
        };
        PasswordResetNotifier notifier = (email, name, link) -> links.add(link);
        Clock clock = new Clock() {
            public java.time.ZoneId getZone() {
                return ZoneOffset.UTC;
            }

            public Clock withZone(java.time.ZoneId zone) {
                return this;
            }

            public Instant instant() {
                return now;
            }
        };
        service = new PasswordRecoveryService(users, hasher, tokens, notifier, clock, "http://app/restablecer");
    }

    private String lastToken() {
        String link = links.get(links.size() - 1);
        return link.substring(link.indexOf("?token=") + 7);
    }

    @Test
    @DisplayName("con un correo conocido envía un enlace con token y guarda solo su hash")
    void sendsLink() {
        service.requestReset("ANA@correo.com");

        assertThat(links).hasSize(1);
        assertThat(links.get(0)).startsWith("http://app/restablecer?token=");
        assertThat(issued.keySet()).doesNotContain(lastToken()).hasSize(1);
    }

    @Test
    @DisplayName("con un correo desconocido no envía nada ni lanza error")
    void unknownEmailDoesNothing() {
        service.requestReset("nadie@correo.com");
        service.requestReset("   ");
        service.requestReset(null);

        assertThat(links).isEmpty();
        assertThat(issued).isEmpty();
    }

    @Test
    @DisplayName("con el enlace se cambia la contraseña y el enlace no sirve dos veces")
    void resetsOnce() {
        service.requestReset("ana@correo.com");
        String token = lastToken();

        service.resetPassword(token, "nuevaclave99");

        assertThat(stored.get(ana.id()).passwordHash()).isEqualTo("hash:nuevaclave99");
        assertThatThrownBy(() -> service.resetPassword(token, "otraclave99")).isInstanceOf(InvalidResetTokenException.class);
    }

    @Test
    @DisplayName("un enlace vencido (más de 30 minutos) se rechaza")
    void expiredLinkRejected() {
        service.requestReset("ana@correo.com");
        String token = lastToken();
        now = now.plus(PasswordRecoveryService.LINK_LIFETIME).plusSeconds(1);

        assertThatThrownBy(() -> service.resetPassword(token, "nuevaclave99")).isInstanceOf(InvalidResetTokenException.class);
        assertThat(stored.get(ana.id()).passwordHash()).isEqualTo("hash:vieja");
    }

    @Test
    @DisplayName("un token inventado o vacío se rechaza")
    void unknownTokenRejected() {
        assertThatThrownBy(() -> service.resetPassword("inventado", "nuevaclave99")).isInstanceOf(InvalidResetTokenException.class);
        assertThatThrownBy(() -> service.resetPassword("", "nuevaclave99")).isInstanceOf(InvalidResetTokenException.class);
    }

    @Test
    @DisplayName("un usuario inactivo no recibe enlace")
    void inactiveUserGetsNoLink() {
        ana.deactivate();

        service.requestReset("ana@correo.com");

        assertThat(links).isEmpty();
    }
}
