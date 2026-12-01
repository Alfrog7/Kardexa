package com.kardexa.notifications.infrastructure.adapter.in.web;

import com.kardexa.notifications.application.port.in.ListNotificationsUseCase;
import com.kardexa.notifications.application.port.in.ListNotificationsUseCase.Viewer;
import com.kardexa.notifications.application.port.in.MarkNotificationsReadUseCase;
import com.kardexa.notifications.domain.model.Notification;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** {@code /api/v1/notifications}: los avisos de la campana (el administrador ve todo; el empleado, su sede). */
@RestController
@RequestMapping("/notifications")
class NotificationController {

    private final ListNotificationsUseCase list;
    private final MarkNotificationsReadUseCase markRead;

    NotificationController(ListNotificationsUseCase list, MarkNotificationsReadUseCase markRead) {
        this.list = list;
        this.markRead = markRead;
    }

    @GetMapping
    FeedResponse list(@AuthenticationPrincipal Jwt jwt) {
        String site = jwt.getClaimAsString("siteId");
        ListNotificationsUseCase.Feed feed = list.list(new Viewer(
                UUID.fromString(jwt.getSubject()),
                "ADMIN".equals(jwt.getClaimAsString("role")),
                site == null ? null : UUID.fromString(site)));
        return new FeedResponse(feed.items().stream().map(NotificationResponse::from).toList(), feed.unread());
    }

    @PostMapping("/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void markAllRead(@AuthenticationPrincipal Jwt jwt) {
        markRead.markAllRead(UUID.fromString(jwt.getSubject()));
    }

    record FeedResponse(List<NotificationResponse> items, int unread) {}

    record NotificationResponse(
            UUID id, String type, String severity, String title, String message, String link, Instant createdAt, boolean unread) {

        static NotificationResponse from(Notification notification) {
            return new NotificationResponse(
                    notification.id(),
                    notification.type(),
                    notification.severity().name(),
                    notification.title(),
                    notification.message(),
                    notification.link(),
                    notification.createdAt(),
                    notification.unread());
        }
    }
}
