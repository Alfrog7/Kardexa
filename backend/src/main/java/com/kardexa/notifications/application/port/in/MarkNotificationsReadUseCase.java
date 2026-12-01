package com.kardexa.notifications.application.port.in;

import java.util.UUID;

/** Marca como leídos todos los avisos existentes hasta ahora. */
public interface MarkNotificationsReadUseCase {

    void markAllRead(UUID userId);
}
