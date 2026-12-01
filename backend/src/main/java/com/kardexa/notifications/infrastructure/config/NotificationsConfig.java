package com.kardexa.notifications.infrastructure.config;

import com.kardexa.notifications.application.port.out.NotificationRepository;
import com.kardexa.notifications.application.service.NotificationService;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Registra el caso de uso de notificaciones como bean (el servicio no lleva anotaciones de Spring). */
@Configuration(proxyBeanMethods = false)
class NotificationsConfig {

    @Bean
    NotificationService notificationService(NotificationRepository notifications) {
        return new NotificationService(notifications, Clock.systemUTC());
    }
}
