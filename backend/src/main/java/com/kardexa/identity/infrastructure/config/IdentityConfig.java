package com.kardexa.identity.infrastructure.config;

import com.kardexa.identity.application.port.out.PasswordHasher;
import com.kardexa.identity.application.port.out.PasswordResetNotifier;
import com.kardexa.identity.application.port.out.PasswordResetTokens;
import com.kardexa.identity.application.port.out.TokenIssuer;
import com.kardexa.identity.application.port.out.UserRepository;
import com.kardexa.identity.application.service.PasswordRecoveryService;
import com.kardexa.identity.application.service.UserManagementService;
import com.kardexa.identity.application.service.UserService;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Registra los casos de uso de identidad como beans (los servicios no llevan anotaciones de Spring). */
@Configuration(proxyBeanMethods = false)
class IdentityConfig {

    @Bean
    UserService userService(UserRepository users, PasswordHasher hasher, TokenIssuer tokens) {
        return new UserService(users, hasher, tokens);
    }

    @Bean
    PasswordRecoveryService passwordRecoveryService(
            UserRepository users,
            PasswordHasher hasher,
            PasswordResetTokens tokens,
            PasswordResetNotifier notifier,
            @Value("${kardexa.app.base-url}") String baseUrl) {
        return new PasswordRecoveryService(
                users, hasher, tokens, notifier, Clock.systemUTC(), baseUrl.replaceAll("/+$", "") + "/restablecer-contrasena");
    }

    @Bean
    UserManagementService userManagementService(UserRepository users, PasswordHasher hasher) {
        return new UserManagementService(users, hasher);
    }
}
