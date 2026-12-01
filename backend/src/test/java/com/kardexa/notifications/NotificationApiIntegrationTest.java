package com.kardexa.notifications;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kardexa.TestSecurity;
import com.kardexa.TestcontainersConfiguration;
import com.kardexa.identity.application.port.out.TokenIssuer;
import com.kardexa.identity.domain.model.Role;
import com.kardexa.shared.domain.MainSite;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/** Los avisos de la campana: nacen de los triggers de V20 y cada persona ve y lee los suyos. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, TestSecurity.class})
@DisplayName("API de notificaciones contra PostgreSQL")
class NotificationApiIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TokenIssuer tokens;

    @BeforeEach
    void clean() {
        jdbc.execute("TRUNCATE notification, notification_read, shift_item, shift, sale_item, sale CASCADE");
        TestSecurity.insertAdmin(jdbc);
    }

    private void insertSale(UUID id, String number) {
        jdbc.update("""
                INSERT INTO sale (id, number, status, total, seller_id, sold_at, site_id)
                VALUES (?, ?, 'REGISTERED', 12.50, ?, now(), ?)""", id, number, TestSecurity.ADMIN_ID, MainSite.ID);
    }

    @Test
    @DisplayName("una venta y su anulación crean avisos que el administrador ve, sin leer")
    void saleAndVoidCreateNotifications() throws Exception {
        UUID sale = UUID.randomUUID();
        insertSale(sale, "V-000001");
        jdbc.update(
                "UPDATE sale SET status = 'VOIDED', void_reason = 'Error de digitación', voided_at = now(), voided_by = ? WHERE id = ?",
                TestSecurity.ADMIN_ID, sale);

        mvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unread").value(2))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[*].type").value(org.hamcrest.Matchers.containsInAnyOrder("SALE", "SALE_VOID")));
    }

    @Test
    @DisplayName("abrir y cerrar un turno avisa; marcar como leídas deja el contador en cero")
    void shiftNotificationsAndRead() throws Exception {
        UUID shift = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO shift (id, site_id, responsible_id, status, opened_at)
                VALUES (?, ?, ?, 'OPEN', now())""", shift, MainSite.ID, TestSecurity.ADMIN_ID);
        jdbc.update("""
                UPDATE shift SET status = 'CLOSED', closed_at = now(), closed_by = ?, expected_amount = 0
                WHERE id = ?""", TestSecurity.ADMIN_ID, shift);

        mvc.perform(get("/api/v1/notifications"))
                .andExpect(jsonPath("$.unread").value(2))
                .andExpect(jsonPath("$.items[0].type").value("SHIFT_CLOSE"));

        Thread.sleep(50);
        mvc.perform(post("/api/v1/notifications/read")).andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/notifications"))
                .andExpect(jsonPath("$.unread").value(0))
                .andExpect(jsonPath("$.items.length()").value(2));

        insertSale(UUID.randomUUID(), "V-000002");
        mvc.perform(get("/api/v1/notifications")).andExpect(jsonPath("$.unread").value(1));
    }

    @Test
    @DisplayName("una trabajadora solo ve los avisos de su sede que no son del dueño")
    void employeeSeesOnlyOwnSiteAlerts() throws Exception {
        insertSale(UUID.randomUUID(), "V-000003");
        UUID otherSite = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO notification (type, severity, title, message, site_id, admin_only) VALUES ('STOCK_LOW', 'WARNING', 'Stock bajo', 'x', ?, false)",
                MainSite.ID);
        jdbc.update(
                "INSERT INTO notification (type, severity, title, message, site_id, admin_only) VALUES ('STOCK_LOW', 'WARNING', 'Stock bajo', 'y', ?, false)",
                otherSite);

        String employee = "Bearer " + TestSecurity.token(tokens, Role.EMPLOYEE, MainSite.ID);
        mvc.perform(get("/api/v1/notifications").header("Authorization", employee))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].message").value("x"));
    }

    @Test
    @DisplayName("sin token responde 401")
    void requiresAuthentication() throws Exception {
        mvc.perform(get("/api/v1/notifications").header("Authorization", ""))
                .andExpect(status().isUnauthorized());
    }
}
