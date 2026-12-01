package com.kardexa.notifications.domain.model;

import java.time.Instant;
import java.util.UUID;

/** Un aviso de la campana. {@code unread} depende de quién lo mira. */
public record Notification(
        UUID id,
        String type,
        Severity severity,
        String title,
        String message,
        String link,
        UUID siteId,
        Instant createdAt,
        boolean unread) {

    public enum Severity {
        INFO,
        SUCCESS,
        WARNING,
        DANGER
    }

    public Notification withUnread(boolean value) {
        return new Notification(id, type, severity, title, message, link, siteId, createdAt, value);
    }
}
