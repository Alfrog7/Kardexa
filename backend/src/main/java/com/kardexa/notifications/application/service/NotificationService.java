package com.kardexa.notifications.application.service;

import com.kardexa.notifications.application.port.in.ListNotificationsUseCase;
import com.kardexa.notifications.application.port.in.MarkNotificationsReadUseCase;
import com.kardexa.notifications.application.port.out.NotificationRepository;
import com.kardexa.notifications.domain.model.Notification;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/** Lista los avisos y marca lo leído. Java puro: se registra en {@code NotificationsConfig}. */
public class NotificationService implements ListNotificationsUseCase, MarkNotificationsReadUseCase {

    /** Cuántos avisos recientes muestra la campana. */
    public static final int LIMIT = 30;

    private final NotificationRepository notifications;
    private final Clock clock;

    public NotificationService(NotificationRepository notifications, Clock clock) {
        this.notifications = Objects.requireNonNull(notifications);
        this.clock = Objects.requireNonNull(clock);
    }

    @Override
    public Feed list(Viewer viewer) {
        if (!viewer.admin() && viewer.siteId() == null) {
            return new Feed(List.of(), 0);
        }
        Instant readUntil = notifications.readUntil(viewer.userId()).orElse(Instant.MIN);
        List<Notification> items = notifications.recent(viewer.admin(), viewer.siteId(), LIMIT).stream()
                .map(notification -> notification.withUnread(notification.createdAt().isAfter(readUntil)))
                .toList();
        return new Feed(items, (int) items.stream().filter(Notification::unread).count());
    }

    @Override
    public void markAllRead(UUID userId) {
        notifications.markReadUntil(userId, Instant.now(clock));
    }
}
