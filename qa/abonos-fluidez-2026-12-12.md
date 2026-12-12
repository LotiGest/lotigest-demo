# LOTIGEST · Fluidez en Abonos (2026-12-12)

Base comparada: `5d21723` (1.0.132). Las pruebas usan datos ficticios. Sin cambios de base de datos, políticas, migraciones, cuotas pactadas ni registros de producción.

- Abono normal: la conciliación visual solo ordena los recibos de los solares elegidos. El calendario se reutiliza dentro del mismo repintado, no entre eventos. Editar monto, fecha o correlativo no reconstruye el aviso de cuota. Se conserva la verificación de copia concurrente; Guardar y registrar otro reutiliza el JSON ya guardado localmente. Solo se formatean los meses alcanzados por un recibo, con los mismos centavos y etiquetas.
- Abonos varios: se conservan los campos y pestañas que no cambian; la validación masiva aprovecha un índice sin cambiar el orden de precedencia ni la comprobación del estado actual. El lote completo conserva una sola escritura local/nube con revisión y comprobación de sus recibos.
- Medición aislada: cuatro consultas de calendario con 50,000 recibos ficticios (24 del solar seleccionado), mediana de nueve ejecuciones Node: 88.7 ms antes, 1.4 ms después. No representa el tiempo total de guardado ni de internet.
- Medición de carga: 30 abonos de un cliente (UI automatizada y D1 local): 4.477 s antes, 0.763 s después para ingresar los campos y avanzar, sin incluir la confirmación de red. El lote guardó 30 folios distintos y L 300,000 en una sola escritura, manteniendo los registros anteriores.
- Regresión: cliente/solar correctos, prima parcial, pago bajo cuota y faltante, liquidación, continuidad con el mismo cliente, recibo impreso y siguiente cliente, prefijos y duplicados, calendario, prelistado por fecha, comprobantes y recuperación local. El tiempo de respuesta de producción depende del teléfono y de la conexión.

Ejecutar `npm run build` y después `node --test --test-force-exit deploy/cloudflare/payment-entry-performance.test.mjs deploy/cloudflare/quick-collection-e2e.test.mjs deploy/cloudflare/multi-date-abonos-ui.test.mjs`.
