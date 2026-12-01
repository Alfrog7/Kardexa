package com.kardexa.identity.application.port.out;

/** Puerto de salida: hace llegar el enlace de recuperación a la persona (por correo). */
public interface PasswordResetNotifier {

    /** No debe lanzar si el envío falla: quien pidió el enlace no debe enterarse de si el correo existe. */
    void send(String email, String fullName, String link);
}
