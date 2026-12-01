package com.kardexa.identity.infrastructure.config;

import com.kardexa.identity.application.port.out.PasswordResetNotifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Envía el enlace por correo con SMTP ({@code spring.mail.*}). Sin servidor configurado (desarrollo local) escribe el
 * enlace en el log para poder probar el flujo completo.
 */
@Component
class MailPasswordResetNotifier implements PasswordResetNotifier {

    private static final Logger log = LoggerFactory.getLogger(MailPasswordResetNotifier.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String from;

    MailPasswordResetNotifier(ObjectProvider<JavaMailSender> mailSender, @Value("${kardexa.mail.from}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Override
    public void send(String email, String fullName, String link) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.warn("SMTP sin configurar: enlace de recuperación para {} -> {}", email, link);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(email);
            message.setSubject("Restablece tu contraseña de Kardexa");
            message.setText("""
                    Hola %s,

                    Recibimos una solicitud para restablecer tu contraseña de Kardexa. Entra a este enlace para elegir una nueva (vale 30 minutos y solo se puede usar una vez):

                    %s

                    Si no lo pediste tú, ignora este correo: tu contraseña no cambia.
                    """.formatted(fullName, link));
            sender.send(message);
        } catch (RuntimeException e) {
            // Quien pidió el enlace no debe enterarse de si el correo existe ni de si el envío falló.
            log.error("No se pudo enviar el correo de recuperación a {}", email, e);
        }
    }
}
