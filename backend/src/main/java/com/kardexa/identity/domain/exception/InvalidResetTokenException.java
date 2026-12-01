package com.kardexa.identity.domain.exception;

import com.kardexa.shared.domain.DomainException;

/** El enlace de recuperación no existe, ya se usó o venció. Responde 422. */
public class InvalidResetTokenException extends DomainException {

    public InvalidResetTokenException() {
        super("RF-05", "El enlace ya no es válido. Pide uno nuevo desde «¿Olvidaste tu contraseña?».");
    }

    @Override
    public String title() {
        return "Enlace no válido";
    }
}
