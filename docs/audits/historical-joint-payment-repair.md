# Reparación histórica de asignaciones por solar

Este mantenimiento es distinto del reparto automático de pagos nuevos. Requiere confirmar los importes históricos de cada solar y revisar los recibos; nunca se ejecuta al abrir una pantalla ni decide por el nombre del cliente.

## Herramientas

- `auditJointAllocationSkew`: revisión de compras con contratos activos del mismo cliente, residencial y fecha. Señala concentraciones graves para investigar; una alerta no autoriza a mover dinero.
- `uniqueHistoricalAllocation`: busca una combinación única de cuotas históricas confirmadas. Rechaza importes desconocidos o ambiguos, incluidas cuotas iguales que no permiten identificar el solar.
- `planHistoricalJointRepair`: conserva primas, fechas, folios, tokens QR, totales por recibo y datos ajenos. Mantiene el ID original, crea asignaciones adicionales dentro del mismo grupo y permite repetir el plan sin duplicar pagos. Excluye movimientos ligados a importaciones históricas.
- `historicalRepairStatements`: prepara un único lote transaccional, con control de revisión, copia exacta de los registros originales, claves nuevas libres y comprobación de operación ya realizada. Un error revierte el lote completo; una revisión o contenido cambiado impide escribir.

## Procedimiento

1. Leer una instantánea consistente y auditar todas las compras con varios solares.
2. Confirmar con el usuario las cuotas históricas necesarias para distinguir recibos individuales de conjuntos.
3. Generar el plan y reconstruir la información del recibo y el calendario en orden cronológico.
4. Validar estado, suma global, suma por recibo, correlativos, fechas y datos no afectados.
5. Simular el lote completo en SQLite y comprobar repetición, fallo y concurrencia.
6. Guardar copias originales tanto en la bitácora privada de reparación como en `app_history`; aplicar con revisión protegida e invalidación de caché.
7. Leer nuevamente D1, comparar todos los registros planificados y los registros no afectados, y revisar Abonos/Mora en una interfaz aislada.

Los datos reales, las instantáneas, los tokens QR y los planes ejecutables de mantenimiento no se incluyen en el repositorio.

## Validación

Cinco pruebas nuevas de planificación, auditoría e integridad transaccional. Trece pruebas relacionadas aprobadas, sin fallos, junto con simulación del lote completo y comprobación de la interfaz con una copia aislada de los datos reparados.

La política vigente de pagos nuevos —cuotas primero y excedente por igual— permanece intacta. No se cambian fechas de contrato ni de primera cuota para ocultar mora real.
