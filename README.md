# Estante

Aplicación de inventario para una tienda pequeña. El ejemplo interactivo representa una papelería ficticia. Se puede usar sin conexión desde un navegador moderno, sin servidor ni dependencias.

![Vista de la aplicación con datos de ejemplo](vista.png)

## Prueba en un minuto

1. Abre `index.html`. Aparecen ocho productos de ejemplo.
2. Busca **Marcador pastel** y selecciona **Movimiento** → **Salida**. Registra 6 unidades. El producto pasará de stock bajo a agotado.
3. En **Movimientos**, revisa el saldo que dejó cada operación. La lista va de la más reciente a la más antigua.
4. Pulsa **Por reponer** para filtrar el catálogo. **Exportar CSV** descarga las filas visibles de la pestaña activa.
5. Elige **Mi inventario** para trabajar en un catálogo separado. Puedes volver a **Ver ejemplo** sin perder cambios.

## Cómo funciona

- Cada producto tiene un código único (SKU). Puedes modificar su nombre, categoría y mínimo. Las búsquedas admiten palabras en cualquier orden y omiten las tildes.
- El saldo se calcula sumando entradas y restando salidas. El stock inicial positivo se registra como una entrada. Los saldos y las cantidades se limitan a 999 999 unidades enteras por producto.
- Se rechazan las salidas superiores a las existencias. Para corregir una operación, registra el movimiento inverso y explica el motivo.
- **Por reponer** incluye los productos agotados y los que tienen existencias iguales o inferiores a su mínimo.
- El historial conserva el código y el saldo de cada operación. El nombre y la categoría corresponden al catálogo actual. Los CSV usan UTF-8, comas y fechas en UTC.

## Pruebas

Con Node.js 24, desde esta carpeta ejecuta `node --test`. Se comprueban los cálculos de saldo, validaciones, edición, búsqueda, restauración del historial y formato CSV. No necesitas Node.js para usar la aplicación.

## Alcance y límites

`inventory.js` contiene la lógica de inventario. `app.js` conecta los formularios, el almacenamiento y las descargas. Los datos se guardan en `localStorage` del navegador. Si no está disponible, aparece un aviso y los cambios quedan en memoria hasta cerrar o recargar la página.

Usa una sola pestaña a la vez. No hay servidor, sincronización entre dispositivos, importación de CSV ni copias de seguridad automáticas. Borrar los datos del navegador o mover los archivos puede dejarte sin acceso al inventario. La persistencia al abrir un archivo local depende del navegador.
