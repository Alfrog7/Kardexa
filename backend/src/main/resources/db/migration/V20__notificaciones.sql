-- V20 · Notificaciones del panel (campana de la cabecera).
-- Los avisos se generan con triggers en la misma transacción que el hecho que los causa: una venta, una anulación,
-- un turno que abre o cierra, un stock que cruza su mínimo o una compra. Así ningún módulo tiene que llamar al otro
-- y un aviso nunca existe sin su causa. Sin llaves foráneas a propósito: el aviso es un registro del momento
-- (nombres ya copiados) y no debe frenar el borrado de sedes ni de usuarios.

CREATE TABLE notification (
    id         uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    type       varchar(20)  NOT NULL,
    severity   varchar(10)  NOT NULL CHECK (severity IN ('INFO', 'SUCCESS', 'WARNING', 'DANGER')),
    title      varchar(120) NOT NULL,
    message    varchar(300) NOT NULL,
    link       varchar(120),
    site_id    uuid,
    admin_only boolean      NOT NULL DEFAULT true,
    created_at timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX ix_notification_created ON notification (created_at DESC);
CREATE INDEX ix_notification_site_created ON notification (site_id, created_at DESC);

-- Cada persona marca como leído todo lo anterior a un instante; lo posterior sigue sin leer.
CREATE TABLE notification_read (
    user_id    uuid        PRIMARY KEY,
    read_until timestamptz NOT NULL
);

CREATE FUNCTION notify_sale() RETURNS trigger
    LANGUAGE plpgsql AS $$
DECLARE
    seller text;
    site_name text;
BEGIN
    SELECT full_name INTO seller FROM app_user WHERE id = NEW.seller_id;
    SELECT name INTO site_name FROM site WHERE id = NEW.site_id;
    IF TG_OP = 'INSERT' THEN
        INSERT INTO notification (type, severity, title, message, link, site_id)
        VALUES ('SALE', 'SUCCESS', 'Venta ' || NEW.number,
                coalesce(seller, 'Alguien') || ' vendió S/ ' || to_char(NEW.total, 'FM999999990.00')
                    || ' en ' || coalesce(site_name, 'la sede') || '.',
                '/ventas', NEW.site_id);
    ELSIF OLD.status = 'REGISTERED' AND NEW.status = 'VOIDED' THEN
        INSERT INTO notification (type, severity, title, message, link, site_id)
        VALUES ('SALE_VOID', 'WARNING', 'Venta ' || NEW.number || ' anulada',
                'Se anuló una venta de S/ ' || to_char(NEW.total, 'FM999999990.00') || ' en '
                    || coalesce(site_name, 'la sede') || ' y el stock volvió al inventario.',
                '/ventas', NEW.site_id);
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER sale_notify_insert AFTER INSERT ON sale
    FOR EACH ROW EXECUTE FUNCTION notify_sale();
CREATE TRIGGER sale_notify_void AFTER UPDATE ON sale
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION notify_sale();

CREATE FUNCTION notify_shift() RETURNS trigger
    LANGUAGE plpgsql AS $$
DECLARE
    person text;
    site_name text;
BEGIN
    SELECT full_name INTO person FROM app_user WHERE id = NEW.responsible_id;
    SELECT name INTO site_name FROM site WHERE id = NEW.site_id;
    IF TG_OP = 'INSERT' THEN
        INSERT INTO notification (type, severity, title, message, link, site_id)
        VALUES ('SHIFT_OPEN', 'INFO', 'Turno abierto',
                coalesce(person, 'Alguien') || ' abrió el turno en ' || coalesce(site_name, 'la sede') || '.',
                '/', NEW.site_id);
    ELSIF OLD.status = 'OPEN' AND NEW.status = 'CLOSED' THEN
        IF NEW.difference IS NOT NULL AND NEW.difference < 0 THEN
            INSERT INTO notification (type, severity, title, message, link, site_id)
            VALUES ('SHIFT_CLOSE', 'DANGER', 'Turno con faltante',
                    coalesce(person, 'Alguien') || ' cerró el turno en ' || coalesce(site_name, 'la sede')
                        || ' y faltan S/ ' || to_char(-NEW.difference, 'FM999999990.00') || '.',
                    '/', NEW.site_id);
        ELSE
            INSERT INTO notification (type, severity, title, message, link, site_id)
            VALUES ('SHIFT_CLOSE', 'SUCCESS', 'Turno cerrado',
                    coalesce(person, 'Alguien') || ' cerró el turno en ' || coalesce(site_name, 'la sede')
                        || CASE WHEN NEW.difference IS NULL THEN '.'
                                WHEN NEW.difference = 0 THEN ' y los pagos cuadran.'
                                ELSE ' y sobran S/ ' || to_char(NEW.difference, 'FM999999990.00') || '.' END,
                    '/', NEW.site_id);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER shift_notify_open AFTER INSERT ON shift
    FOR EACH ROW EXECUTE FUNCTION notify_shift();
CREATE TRIGGER shift_notify_close AFTER UPDATE ON shift
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION notify_shift();

-- Stock que cruza su mínimo (o llega a cero): lo ven también las trabajadoras de esa sede.
CREATE FUNCTION notify_low_stock() RETURNS trigger
    LANGUAGE plpgsql AS $$
DECLARE
    product_name text;
    minimum numeric;
    site_name text;
BEGIN
    SELECT name, min_stock INTO product_name, minimum FROM product WHERE id = NEW.product_id;
    SELECT name INTO site_name FROM site WHERE id = NEW.site_id;
    IF NEW.quantity = 0 AND OLD.quantity > 0 THEN
        INSERT INTO notification (type, severity, title, message, link, site_id, admin_only)
        VALUES ('STOCK_OUT', 'DANGER', 'Producto agotado',
                coalesce(product_name, 'Un producto') || ' se agotó en ' || coalesce(site_name, 'la sede') || '.',
                '/inventario?producto=' || NEW.product_id, NEW.site_id, false);
    ELSIF minimum IS NOT NULL AND NEW.quantity <= minimum AND OLD.quantity > minimum THEN
        INSERT INTO notification (type, severity, title, message, link, site_id, admin_only)
        VALUES ('STOCK_LOW', 'WARNING', 'Stock bajo',
                coalesce(product_name, 'Un producto') || ' llegó a ' || trim(trailing '.' FROM trim(trailing '0' FROM NEW.quantity::text))
                    || ' en ' || coalesce(site_name, 'la sede') || ' (mínimo ' || trim(trailing '.' FROM trim(trailing '0' FROM minimum::text)) || ').',
                '/inventario?producto=' || NEW.product_id, NEW.site_id, false);
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER product_stock_notify AFTER UPDATE OF quantity ON product_stock
    FOR EACH ROW WHEN (OLD.quantity IS DISTINCT FROM NEW.quantity) EXECUTE FUNCTION notify_low_stock();

CREATE FUNCTION notify_purchase() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO notification (type, severity, title, message, link, site_id)
        VALUES ('PURCHASE', 'INFO', 'Compra registrada',
                'Se registró una compra por S/ ' || to_char(NEW.total, 'FM999999990.00') || '.',
                '/compras', NEW.site_id);
    ELSIF OLD.status = 'REGISTERED' AND NEW.status = 'VOIDED' THEN
        INSERT INTO notification (type, severity, title, message, link, site_id)
        VALUES ('PURCHASE_VOID', 'WARNING', 'Compra anulada',
                'Se anuló una compra de S/ ' || to_char(NEW.total, 'FM999999990.00') || '.',
                '/compras', NEW.site_id);
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER purchase_notify_insert AFTER INSERT ON purchase
    FOR EACH ROW EXECUTE FUNCTION notify_purchase();
CREATE TRIGGER purchase_notify_void AFTER UPDATE ON purchase
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION notify_purchase();

COMMENT ON TABLE notification IS 'Avisos de la campana: ventas, turnos, stock bajo y compras, creados por triggers';
COMMENT ON TABLE notification_read IS 'Hasta cuándo leyó cada persona sus avisos';
