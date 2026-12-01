package com.kardexa.identity.infrastructure.adapter.in.web;

import com.kardexa.identity.application.port.in.ChangePasswordUseCase;
import com.kardexa.identity.application.port.in.ChangePasswordUseCase.ChangePasswordCommand;
import com.kardexa.identity.application.port.in.GetCurrentUserUseCase;
import com.kardexa.identity.application.port.in.LoginUseCase;
import com.kardexa.identity.application.port.in.LoginUseCase.LoginCommand;
import com.kardexa.identity.application.port.in.LoginUseCase.LoginResult;
import com.kardexa.identity.application.port.in.RecoverPasswordUseCase;
import com.kardexa.identity.application.port.in.RegisterFirstAdminUseCase;
import com.kardexa.identity.application.port.in.RegisterFirstAdminUseCase.RegisterFirstAdminCommand;
import com.kardexa.identity.domain.model.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** {@code /api/v1/auth} según el contrato {@code docs/api/openapi.yaml} (HU-01). */
@RestController
@RequestMapping("/auth")
class AuthController {

    private final RegisterFirstAdminUseCase registerFirstAdmin;
    private final LoginUseCase loginUseCase;
    private final GetCurrentUserUseCase getCurrentUser;
    private final ChangePasswordUseCase changePassword;
    private final RecoverPasswordUseCase recoverPassword;

    AuthController(
            RegisterFirstAdminUseCase registerFirstAdmin,
            LoginUseCase loginUseCase,
            GetCurrentUserUseCase getCurrentUser,
            ChangePasswordUseCase changePassword,
            RecoverPasswordUseCase recoverPassword) {
        this.recoverPassword = recoverPassword;
        this.registerFirstAdmin = registerFirstAdmin;
        this.loginUseCase = loginUseCase;
        this.getCurrentUser = getCurrentUser;
        this.changePassword = changePassword;
    }

    @PostMapping("/login")
    TokenResponse login(@Valid @RequestBody LoginRequest request) {
        return TokenResponse.from(loginUseCase.login(new LoginCommand(request.email(), request.password())));
    }

    @GetMapping("/me")
    UserResponse me(@AuthenticationPrincipal Jwt jwt) {
        return UserResponse.from(getCurrentUser.getCurrent(UUID.fromString(jwt.getSubject())));
    }

    /** Público: dice si todavía falta crear al primer administrador; no revela nada más. */
    @GetMapping("/setup-status")
    SetupStatusResponse setupStatus() {
        return new SetupStatusResponse(registerFirstAdmin.isSetupPending());
    }

    record SetupStatusResponse(boolean pending) {}

    @PostMapping("/setup")
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse setup(@Valid @RequestBody RegisterAdminRequest request) {
        return UserResponse.from(registerFirstAdmin.register(
                new RegisterFirstAdminCommand(request.fullName(), request.email(), request.password())));
    }

    record RegisterAdminRequest(
            @NotBlank(message = "El nombre es obligatorio.")
            @Size(min = User.NAME_MIN_LENGTH, max = User.NAME_MAX_LENGTH,
                    message = "Debe tener entre {min} y {max} caracteres.")
            String fullName,
            @NotBlank(message = "El correo es obligatorio.")
            @Email(message = "El correo no es válido.")
            @Size(max = User.EMAIL_MAX_LENGTH, message = "Es demasiado largo.")
            String email,
            @NotBlank(message = "La contraseña es obligatoria.")
            @Size(min = 8, max = 72, message = "Debe tener entre {min} y {max} caracteres.")
            String password) {}

    @PutMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changeOwnPassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangePasswordRequest request) {
        changePassword.changePassword(new ChangePasswordCommand(
                UUID.fromString(jwt.getSubject()), request.currentPassword(), request.newPassword()));
    }

    record ChangePasswordRequest(
            @NotBlank(message = "La contraseña actual es obligatoria.") String currentPassword,
            @NotBlank(message = "La contraseña nueva es obligatoria.")
            @Size(min = 8, max = 72, message = "Debe tener entre {min} y {max} caracteres.")
            String newPassword) {}

    /** Público. Responde siempre igual, exista o no el correo. */
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        recoverPassword.requestReset(request.email());
    }

    record ForgotPasswordRequest(
            @NotBlank(message = "El correo es obligatorio.")
            @Email(message = "El correo no es válido.")
            @Size(max = User.EMAIL_MAX_LENGTH, message = "Es demasiado largo.")
            String email) {}

    /** Público: el enlace del correo es la prueba de que quien lo usa es la persona. */
    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        recoverPassword.resetPassword(request.token(), request.newPassword());
    }

    record ResetPasswordRequest(
            @NotBlank(message = "El enlace no es válido.") String token,
            @NotBlank(message = "La contraseña nueva es obligatoria.")
            @Size(min = 8, max = 72, message = "Debe tener entre {min} y {max} caracteres.")
            String newPassword) {}

    record LoginRequest(
            @NotBlank(message = "El correo es obligatorio.") String email,
            @NotBlank(message = "La contraseña es obligatoria.") String password) {}

    record TokenResponse(String accessToken, String tokenType, long expiresIn, UserResponse user) {

        static TokenResponse from(LoginResult result) {
            return new TokenResponse(
                    result.token().value(), "Bearer", result.token().expiresInSeconds(), UserResponse.from(result.user()));
        }
    }

    record UserResponse(UUID id, String fullName, String email, String role, boolean active, UUID siteId) {

        static UserResponse from(User user) {
            return new UserResponse(
                    user.id(), user.fullName(), user.email(), user.role().name(), user.isActive(), user.siteId());
        }
    }
}
