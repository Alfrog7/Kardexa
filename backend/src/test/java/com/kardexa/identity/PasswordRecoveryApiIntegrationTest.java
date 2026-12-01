package com.kardexa.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kardexa.TestcontainersConfiguration;
import com.kardexa.identity.application.port.out.PasswordResetNotifier;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Recuperar contraseña de punta a punta: pedir el enlace y elegir una contraseña nueva. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, PasswordRecoveryApiIntegrationTest.Mailbox.class})
@DisplayName("API de recuperar contraseña contra PostgreSQL")
class PasswordRecoveryApiIntegrationTest {

    private static final String BASE = "/api/v1/auth";
    private static final List<String> LINKS = new ArrayList<>();

    @TestConfiguration(proxyBeanMethods = false)
    static class Mailbox {

        @Bean
        @Primary
        PasswordResetNotifier capturingNotifier() {
            return (email, name, link) -> LINKS.add(link);
        }
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void createAdmin() throws Exception {
        LINKS.clear();
        jdbc.execute("TRUNCATE app_user CASCADE");
        json("setup", "{\"fullName\": \"Ana Pérez\", \"email\": \"ana@correo.com\", \"password\": \"secreta123\"}")
                .andExpect(status().isCreated());
    }

    private ResultActions json(String path, String body) throws Exception {
        return mvc.perform(post(BASE + "/" + path)
                .header("Authorization", "")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private String token() {
        String link = LINKS.get(LINKS.size() - 1);
        return link.substring(link.indexOf("?token=") + 7);
    }

    @Test
    @DisplayName("pedir el enlace responde 204 igual con un correo que existe y con uno que no")
    void sameAnswerForAnyEmail() throws Exception {
        json("forgot-password", "{\"email\": \"ana@correo.com\"}").andExpect(status().isNoContent());
        json("forgot-password", "{\"email\": \"nadie@correo.com\"}").andExpect(status().isNoContent());

        assertThat(LINKS).hasSize(1);
    }

    @Test
    @DisplayName("con el enlace se cambia la contraseña; la vieja deja de servir y el enlace no se reutiliza")
    void resetsPassword() throws Exception {
        json("forgot-password", "{\"email\": \"ana@correo.com\"}").andExpect(status().isNoContent());
        String body = "{\"token\": \"" + token() + "\", \"newPassword\": \"nuevaclave99\"}";

        json("reset-password", body).andExpect(status().isNoContent());

        json("login", "{\"email\": \"ana@correo.com\", \"password\": \"nuevaclave99\"}").andExpect(status().isOk());
        json("login", "{\"email\": \"ana@correo.com\", \"password\": \"secreta123\"}").andExpect(status().isUnauthorized());
        json("reset-password", body)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.rule").value("RF-05"));
    }

    @Test
    @DisplayName("pedir otro enlace deja sin efecto el anterior")
    void newLinkReplacesOld() throws Exception {
        json("forgot-password", "{\"email\": \"ana@correo.com\"}");
        String first = token();
        json("forgot-password", "{\"email\": \"ana@correo.com\"}");

        json("reset-password", "{\"token\": \"" + first + "\", \"newPassword\": \"nuevaclave99\"}")
                .andExpect(status().isUnprocessableContent());
        json("reset-password", "{\"token\": \"" + token() + "\", \"newPassword\": \"nuevaclave99\"}")
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("una contraseña corta o un token inventado se rechazan")
    void rejectsInvalid() throws Exception {
        json("reset-password", "{\"token\": \"x\", \"newPassword\": \"corta\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("newPassword"));
        json("reset-password", "{\"token\": \"inventado\", \"newPassword\": \"nuevaclave99\"}")
                .andExpect(status().isUnprocessableContent());
    }
}
