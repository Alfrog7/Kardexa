/**
 * <b>Notificaciones</b>: los avisos de la campana (ventas, turnos, stock bajo y compras). Los crean triggers de la
 * base (V20) en la misma transacción del hecho; este módulo solo los lista y marca lo leído.
 *
 * <p>Estructura hexagonal según el ADR 0002.
 */
package com.kardexa.notifications;
