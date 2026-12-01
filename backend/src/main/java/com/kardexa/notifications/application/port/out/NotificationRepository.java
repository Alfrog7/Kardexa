package com.kardexa.notifications.application.port.out;

import com.kardexa.notifications.domain.model.Notification;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de salida: dónde viven los avisos y lo que cada persona ya leyó. */
public interface NotificationRepository {

    /** Los más recientes primero. El administrador ve todos; una trabajadora, los de su sede que no son solo del dueño. */
    List<Notification> recent(boolean admin, UUID siteId, int limit);

    Optional<Instant> readUntil(UUID userId);

    void markReadUntil(UUID userId, Instant instant);
}
