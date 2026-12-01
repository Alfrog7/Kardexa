package com.kardexa.notifications.application.port.in;

import com.kardexa.notifications.domain.model.Notification;
import java.util.List;
import java.util.UUID;

/** Los avisos recientes que una persona puede ver, con cuántos no ha leído. */
public interface ListNotificationsUseCase {

    Feed list(Viewer viewer);

    /** {@code siteId} es la sede de una trabajadora; el administrador ve todas. */
    record Viewer(UUID userId, boolean admin, UUID siteId) {}

    record Feed(List<Notification> items, int unread) {}
}
