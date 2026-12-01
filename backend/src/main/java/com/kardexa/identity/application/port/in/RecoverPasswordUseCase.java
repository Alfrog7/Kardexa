package com.kardexa.identity.application.port.in;

/** Recuperar la contraseña por correo: se pide un enlace y con él se elige una contraseña nueva. */
public interface RecoverPasswordUseCase {

    /**
     * Envía el enlace si el correo es de un usuario activo. No dice si existe: la respuesta es siempre la misma,
     * para que nadie pueda averiguar quién tiene cuenta.
     */
    void requestReset(String email);

    /** Cambia la contraseña con el enlace recibido; sirve una sola vez y vence a los 30 minutos. */
    void resetPassword(String token, String newPassword);
}
