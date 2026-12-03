# LOTIGEST PRO — revisión funcional 1.0.112

Fecha en Honduras: 2 de diciembre de 2026.

## Resultado

| Ejecución | Pruebas | Aprobadas | Fallidas |
|---|---:|---:|---:|
| Base 1.0.111 | 656 | 620 | 36 |
| Revisión final 1.0.112 | 658 | 658 | 0 |

Compilación correcta. Comando completo y lista de fallos previos: `2026-12-02-functional-results.json`.

## Corrección del programa

La copia local de una cola con 3,000 clientes ficticios no cabía bajo el límite artificial de 100,000 caracteres de la prueba. Se cambió el índice del compresor de tres a ocho caracteres, que es la coincidencia mínima útil. La copia conserva revisión, base confirmada, cambios locales, mutación pendiente y caracteres Unicode.

La descompresión concatenaba y recortaba la cadena acumulada en cada referencia. Se reemplazó por un búfer UTF-16 que crece y admite referencias solapadas. Conserva el formato v4 existente y rechaza referencias inválidas.

Medición local sintética, una ejecución con tres copias de un estado de 3,000 clientes: 749,451 caracteres antes de comprimir; 189,457 con el compresor anterior y 83,936 con el nuevo. Recuperación medida: 5,495 ms antes y 45 ms después. No son tiempos medidos en Android ni garantías para equipos concretos.

## Pruebas actualizadas

Se corrigieron 35 fallos de pruebas desactualizadas: dependencias omitidas en entornos aislados, formulario de contrato en una pantalla, precios y primas editables actuales, separación de compras por fecha, activación inmediata del contrato sin simular cobros, descarga PDF y confirmación posterior al guardado. Se mantuvieron las verificaciones financieras y se cargaron las funciones reales de agrupación y validación donde faltaban. No se cambió la lógica financiera para resolver esos fallos.

Se añadieron dos pruebas del códec: compatibilidad de tokens v4 y referencias solapadas; recuperación exacta de UTF-16, marcadores y cambios finales en textos variados.

## Recorridos comprobados

- Cliente y contrato con prima, dos parciales que completan una cuota, 30 recibos sucesivos y segundo contrato del mismo cliente.
- Correlativos repetidos y pagos superiores al saldo rechazados sin cambiar la revisión guardada.
- Apartado convertido en contrato conservando titular, sin cobro ficticio.
- Historial, calendarios, finanzas, recibos PDF y recuperación al reabrir.
- Excel, perfiles, concurrencia, caché, desconexión y sincronización; navegación y reglas de diseño móvil/PC.

## Alcance

Pruebas automatizadas de la aplicación compilada, jsdom y D1 simulado con SQLite. La versión publicada base se comprobó mediante el estado de despliegue. No se registraron pagos ni clientes ficticios en producción. Las pruebas no certifican cámara OCR, biometría, impresoras, entrega de WhatsApp ni velocidad física en el teléfono del usuario.
