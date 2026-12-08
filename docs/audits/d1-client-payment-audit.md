# Auditoría de abonos por cliente fuera de D1

Una consulta de diagnóstico que cruza `app_records` consigo misma y extrae los IDs desde JSON puede llevarse la cuota diaria aunque devuelva un solo resultado. No repita el cruce completo en el editor SQL de la base publicada. Que el nombre de la base contenga «pruebas» no garantiza que esté aislada: antes de usar cualquier base, revise qué despliegue está conectado.

Para conciliar abonos, trabaje con una **copia SQLite ya autorizada en un equipo privado**. La herramienta abre la copia en modo solo lectura y no hace peticiones de red:

```sh
node scripts/d1-client-payment-audit-cli.mjs /ruta/privada/copia.sqlite cliente-ficticio-1 cliente-ficticio-2
node --test scripts/d1-client-payment-audit.test.mjs
```

El comando usa Node con `node:sqlite` (por ejemplo, Node 24). El formato de entrada es una copia SQLite que contiene `app_records`, no un JSON ni un archivo SQL de exportación. No genere o descargue una copia real solo para probar este comando. No incluya copias, identificadores ni resultados reales en GitHub, registros de CI o tickets públicos.

El auditor lee solo los rangos indexados de ventas, pagos y su orden. Reconstruye fragmentos antes de interpretar JSON y cruza los IDs en memoria en una pasada. Admite hasta 50 clientes y 6,000 fragmentos de cada rango; se detiene si falta una colección, hay fragmentos inconsistentes o se excede el tope. Nunca emite un total parcial. El resultado es **cantidad y suma en centavos de los abonos de `payments`** asociados a las ventas: no es saldo del cliente ni incluye saldos iniciales, pagos de propietario ni movimientos históricos sin publicar. No modifica el programa de producción.

Como prevención operativa, ejecute auditorías y comparaciones grandes en una copia privada. Use la analítica de Cloudflare para atribuir consumo sin volver a ejecutar una consulta costosa. Las métricas D1 muestran el SQL normalizado y su costo, pero no identifican quién lanzó una consulta. Ningún cambio en la app puede impedir por sí solo que una cuenta autorizada ejecute SQL manual en la misma base.
