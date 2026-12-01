package com.kardexa.notifications.infrastructure.adapter.out.persistence;

import com.kardexa.notifications.application.port.out.NotificationRepository;
import com.kardexa.notifications.domain.model.Notification;
import com.kardexa.notifications.domain.model.Notification.Severity;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Lee los avisos con SQL y guarda hasta cuándo leyó cada persona. */
@Component
class NotificationJdbcAdapter implements NotificationRepository {

    private final JdbcClient jdbc;

    NotificationJdbcAdapter(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Notification> recent(boolean admin, UUID siteId, int limit) {
        String where = admin ? "TRUE" : "admin_only = false AND site_id = :siteId";
        JdbcClient.StatementSpec spec = jdbc.sql("""
                SELECT id, type, severity, title, message, link, site_id, created_at
                FROM notification WHERE %s ORDER BY created_at DESC LIMIT :limit""".formatted(where))
                .param("limit", limit);
        if (!admin) {
            spec = spec.param("siteId", siteId);
        }
        return spec.query((rs, row) -> new Notification(
                        rs.getObject("id", UUID.class),
                        rs.getString("type"),
                        Severity.valueOf(rs.getString("severity")),
                        rs.getString("title"),
                        rs.getString("message"),
                        rs.getString("link"),
                        rs.getObject("site_id", UUID.class),
                        rs.getTimestamp("created_at").toInstant(),
                        false))
                .list();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Instant> readUntil(UUID userId) {
        return jdbc.sql("SELECT read_until FROM notification_read WHERE user_id = :userId")
                .param("userId", userId)
                .query((rs, row) -> rs.getTimestamp("read_until").toInstant())
                .optional();
    }

    @Override
    @Transactional
    public void markReadUntil(UUID userId, Instant instant) {
        jdbc.sql("""
                INSERT INTO notification_read (user_id, read_until) VALUES (:userId, :at)
                ON CONFLICT (user_id) DO UPDATE SET read_until = GREATEST(notification_read.read_until, :at)""")
                .param("userId", userId)
                .param("at", Timestamp.from(instant))
                .update();
    }
}
