# #XqPUEDES · Allyson Ariza

## 1. Backend de Allyson · Render y MongoDB Atlas

El proyecto de Atlas **XqPUEDES** está en la organización de Allyson, con el clúster gratuito **XqPUEDES** en AWS Virginia. La base `xqpuedes` separa las colecciones de demostración con el prefijo `preview_`. El catálogo, 26 cuentas y 30 pagos ficticios están cargados. Render utiliza Node 24 y el comando de inicio `npm start`.

### [Panel V2](https://xqpuedes-v2.onrender.com/admin) · Rama `frontend-v2`

Entra con `PREVIEW_ADMIN_EMAIL` y `PREVIEW_ADMIN_PASSWORD` del archivo privado de la V2. Usa el código temporal del autenticador configurado con `PREVIEW_TOTP_SECRET`. Si ya estás en la cuenta de socia, pulsa **Cambiar de cuenta**. La demo V2 usa memoria temporal y se reinicia con el servidor.

- En **Entrenamientos, Programas, Recetas y Artículos**, selecciona la ficha para editarla. **Borrador** la oculta. **Solo miembros** permite consultar la ficha y reserva los detalles. **Público** abre el contenido, incluido el temporizador de las rutinas. Los vídeos completos y el guardado de progreso requieren membresía. Cada sesión de un programa conserva su propio acceso.
- La estrella destaca o retira un recurso de los destacados. Las flechas reordenan dentro de cada grupo con los filtros desactivados. Las tres primeras posiciones destacadas de Programas se muestran en Inicio. Si no hay ninguna, se oculta esa sección. Las flechas dentro de una ficha de programa modifican el orden de sus sesiones semanales.
- La estrella y las flechas de la lista guardan al instante. Para editar una ficha pulsa **Guardar cambios**. Si otro editor ha cambiado el catálogo, usa **Actualizar** antes de repetir el cambio.

- **Usuarios → Crear cuenta de prueba** genera credenciales de una compra ficticia en la V2. En otra ventana privada entra en Mi cuenta, elige plan y pulsa **Simular pago**. En Pagos, actualiza la lista, filtra **Por aprobar** y busca el correo. Revisar antes de aprobar. La renovación conserva el tiempo pendiente. Las cuentas de prueba usan memoria temporal.
- **Contenido** permite editar y previsualizar seis páginas antes de publicar en bloque. Los cambios aún sin publicar solo viven en la pestaña. **Mi progreso** sincroniza los días del gráfico semanal, el plan, el calendario y el historial mensual.
- **Pruebas**. Ejecuta `npm test`, `npm run browser`, `node test/preview.js` y `node test/load.js` con Node 24 y Chromium. La prueba de carga crea un servidor local aislado y evalúa 216 lecturas con 1, 5 y 15 solicitudes simultáneas.

### Entorno de prueba alojado

[Web en Render](https://xqpuedes-allyson.onrender.com) · [Mi cuenta](https://xqpuedes-allyson.onrender.com/cuenta) · [Administración](https://xqpuedes-allyson.onrender.com/admin)

El despliegue inicial verificado usa `PREVIEW_STORAGE=memory`. Los cambios se reinician al detenerse la instancia gratuita. El catálogo y las cuentas alojados en Atlas están separados de esta copia. Para pasar a la demo persistente, completar la autorización del usuario de base de datos y la lista de redes de Render, cambiar a `PREVIEW_STORAGE=atlas` y volver a desplegar. Con Atlas seleccionado, un fallo de conexión detiene el inicio. Nunca se cambia a memoria automáticamente. La variable temporal `REPORT_EGRESS=true` permite identificar la IP del proceso en los registros durante la configuración. Para la lista definitiva consultar Connect → Outbound. Los despliegues desde la rama `main` de Team Focus son manuales.

- El archivo privado de entrega contiene la configuración de Render y las dos cuentas de demostración. Usar los valores de `PREVIEW_MEMBER_EMAIL` y `PREVIEW_MEMBER_PASSWORD` para entrar en **Mi cuenta**. Para administrar, entrar con `PREVIEW_ADMIN_EMAIL` y `PREVIEW_ADMIN_PASSWORD` y configurar `PREVIEW_TOTP_SECRET` como clave manual en una aplicación de autenticación (TOTP de seis dígitos, SHA-1, 30 segundos). Un código solo sirve una vez. En la demo las contraseñas se sincronizan al reiniciar el servidor.
- `PREVIEW_MODE=true` reserva el acceso a cuentas de prueba. No usar datos reales. Registro, restablecimiento por correo, invitaciones, eliminación de cuentas, ventas y devoluciones externas quedan desactivados. Se puede simular una devolución en Administración. La guía local funciona sin una clave de OpenAI.
- Para habilitar producción, quitar las variables `PREVIEW_*`, configurar las credenciales de correo y usar una clave de cifrado propia de producción. El servidor abrirá las colecciones sin prefijo. Si se quieren conservar ediciones de la demo, exportar únicamente el catálogo e imágenes antes del primer arranque de producción. No trasladar usuarios ficticios.
- `.env` se carga automáticamente en local. Para la demo local usar `.env.example` sin credenciales de proveedores. `.env.render` corresponde al servicio alojado y se importa en Environment de Render. Mantener los archivos privados y `data/` fuera de Git, del ZIP de código y del navegador. No usar prefijos `VITE_` en secretos. La clave de cifrado debe permanecer estable mientras haya datos cifrados.

### Plantilla de producción

Los valores entre signos de menor y mayor son marcadores. Sustituirlos antes de conectar el servicio.

```dotenv
NODE_ENV=production
BASE_URL=https://<dominio-real>
MONGODB_DB=xqpuedes
MONGODB_URI=mongodb+srv://xqpuedes_app:<clave-codificada>@<host-atlas>/xqpuedes?retryWrites=true&w=majority
RESEND_API_KEY=<clave-resend>
MAIL_FROM="Allyson Ariza <equipo@dominio-verificado>"
SUPPORT_EMAIL=<correo-de-soporte>
PRIVATE_DATA_KEY=<64-caracteres-hexadecimales>
AI_DAILY_LIMIT=15
SALES_ENABLED=false
REFUNDS_ENABLED=false
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
CF_ACCOUNT_ID=
CF_STREAM_TOKEN=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
```

Para generar una clave nueva en una terminal privada ejecuta `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Conserva `PRIVATE_DATA_KEY` en un gestor de secretos y respáldala por separado. Es obligatoria en producción y para la aplicación con MongoDB. Cambiarla sin migrar los registros hace ilegibles los datos cifrados y las copias anteriores. En SQLite local, si se omite, se genera `data/private.key` una sola vez.

### Orden de conexión

1. **MongoDB Atlas.** En un proyecto independiente de Allyson crear el clúster cerca de la región de Render. En Database Access crear el usuario de base de datos `xqpuedes_app` con rol `readWrite` solo en `xqpuedes`. Registrar la contraseña privada o generar una nueva. En Connect → Drivers → Node.js copiar el host SRV real y conservar las opciones del proveedor. Codificar los caracteres reservados de la contraseña solo en la URI. La contraseña de la demo se codifica directamente en la URI.
2. **Red.** En Network Access de Atlas autorizar las IP o rangos de salida del servicio que muestra Render en Connect → Outbound. Evitar el acceso global. Si el servicio aún no existe, completar la lista tras crearlo y repetir el despliegue. Para migrar desde un equipo local, autorizar su IP temporalmente y retirarla después.
3. **Correo.** Verificar el dominio en Resend con sus registros DNS y generar una clave de envío. Configurar el remitente y el correo de soporte. El servidor de producción requiere estas variables al arrancar, aunque las ventas sigan deshabilitadas.
4. **Contenido.** Si se quieren trasladar ediciones del catálogo, ejecutar la migración del apartado de traslado antes del primer arranque con Atlas. En caso contrario, el primer arranque crea el catálogo inicial. No copiar las cuentas demo.
5. **Render.** Crear un Blueprint nuevo desde el repositorio privado de Allyson con `render.yaml`. Comprobar que el nombre esté libre. El Blueprint define Node 24 mediante `package.json`, compilación `npm ci --include=dev && npm run build`, inicio `npm start`, plan inicial gratuito y salud en `/api/health`. Render asigna `PORT`. En la creación introducir las seis variables marcadas con `sync: false`. Confirmar que `BASE_URL` coincida con el origen HTTPS asignado, sin rutas. El nombre propuesto en el borrador podría cambiar.
6. **Variables adicionales.** En el servicio → Environment añadir `MONGODB_DB=xqpuedes`, `SALES_ENABLED=false` y `REFUNDS_ENABLED=false`. Añadir las claves opcionales únicamente cuando los proveedores estén listos. Para cambios posteriores de secretos usar Environment y volver a desplegar. El Blueprint mantiene los valores declarados con `value` y solo solicita los de `sync: false` al crear el servicio.
7. **Validación.** Confirmar que `GET /api/health` devuelve `{"ok":true}`, abrir el catálogo y probar registro, correo, verificación e inicio de sesión. Comprobar que los cambios persisten tras reiniciar. Registrar y verificar a la titular y ejecutar `npm run admin -- correo@dominio.com` desde un entorno privado conectado a esa misma base. Volver a iniciar sesión y revisar `/admin`.

## Abrir y probar

Con Node.js 24, desde la carpeta del proyecto, sin credenciales de servicios:

```sh
npm ci
npm run local
```

Abre [Mi cuenta](http://localhost:3000/cuenta). La terminal muestra las contraseñas aleatorias de `socia@example.test` y `admin@example.test`. Ambas tienen acceso de prueba. La segunda incluye **Mi cuenta → Administración**. Al iniciar una demo nueva hay **26 cuentas y 30 pagos ficticios**, con renovaciones, bajas y una devolución. Las dos cuentas de acceso parten de 18 entrenamientos, un programa, seis mediciones y dos fotografías de catálogo. Las imágenes ilustran la comparación, sin atribuir resultados físicos a las personas retratadas.

- `npm run local` compila, prepara `data/demo.sqlite` y renueva las dos contraseñas. Conserva los cambios guardados en la demo. `npm run preview` vuelve a abrirla sin cambiar contraseñas. Ambos requieren SQLite sin servicios externos.
- `npm start` abre la compilación con la base normal, `data/local.sqlite` o MongoDB. `npm run dev` utiliza esa misma configuración durante el desarrollo. Sin Resend, los enlaces y códigos de correo solo aparecen en la terminal. Mantén esa terminal en privado.
- `npm test` ejecuta 13 pruebas. Para repetir el flujo HTTP de registro, sesiones y cobros con MongoDB 8 local en el puerto 27971, usa `TEST_MONGO_LOCAL=1 npm test`. El resto de las pruebas conserva sus datos aislados. `npm run browser` compila y ejecuta Chromium en doce rutas y seis anchos de 320 a 1200 px, con capturas adicionales a 1440 px. Configura `CHROMIUM` si el ejecutable está fuera de `/usr/bin/chromium`. Las capturas van a `test-output/`. Los servicios externos se simularon.

### Recorrido de la demo

| Prueba | Qué observar |
| --- | --- |
| **Mi progreso → Editar plan** | Cambia los días, el nivel, el lugar, el equipo y la meta mensual. Elige un día del calendario para ver una sugerencia o descanso. Las limitaciones físicas declaradas sustituyen la sugerencia por un aviso de consulta profesional. |
| **Entrenamientos → En casa** | Abre la [sesión inicial](http://localhost:3000/sesion/base), inicia y pausa el reloj. Completa el calentamiento, cambia a la alternativa sin equipo y registra 9 repeticiones. Recarga durante el descanso y continúa. Al registrar la sesión verás minutos, series, repeticiones y carga en el historial del mes. |
| **Mi progreso → Evolución física** | Cambia entre peso, cintura, cadera y brazo. Añade una medición para actualizar los últimos 12 puntos. Compara dos fechas o sube una foto. Hay espacio para ocho fotos privadas en JPEG, PNG o WebP de hasta 6 MB de entrada. |
| **Chat IA** | Prueba «Tengo diez minutos en casa», «Quiero una cena» y «Me duelen las rodillas». En la demo se muestra la guía local o el aviso de seguridad. Una consulta de riesgo puede mantener el aviso en los turnos posteriores. |
| **Administración → Resumen** | Alterna días, meses y años. Pulsa una barra para ver su importe y exporta el historial completo a Excel. Examina las sesiones más populares y las cuentas con actividad en los últimos 30 días. |
| **Administración → Pagos** | Abre un cobro de ejemplo y pulsa **Simular devolución**. Tras confirmar se recalculan acceso e ingresos. Revisa **Actividad** y vuelve a exportar para comparar. La prueba modifica la base de demostración y no mueve dinero. |
| **Administración → Usuarios** | Filtra por vigencia. Concede edición a la cuenta de socia y vuelve a entrar con ella. Podrá editar entrenamientos, programas, artículos, recetas y sus archivos. Usuarios, precios y pagos quedan restringidos. Cambiar el rol cierra las sesiones de la cuenta afectada. |
| **Administración → Entrenamientos** | Abre una ficha y despliega **Rutina guiada**. Prueba a reorganizar ejercicios, cambiar tiempos, series, descansos, repeticiones o alternativas. El servidor comprueba que la suma coincida con la duración y admite hasta 200 series en 99 bloques. |

## Avances y criterios de funcionamiento

- **Catálogo y entrenamiento.** Hay 10 rutinas guiadas, 14 programas, 6 recetas y 2 artículos. Las fichas nuevas sin bloques reparten la duración entre líneas de instrucciones. Se confirma cada serie manualmente y el descanso puede avanzar solo. Se guardan hasta diez sesiones en curso por cuenta, al pausar, cambiar de etapa o aproximadamente cada diez segundos con el reloj activo. El guardado requiere conexión. Se mantienen calendario mensual, racha, avance de programas y cuatro insignias.
- **Cuenta y privacidad.** Registro, verificación, recuperación, foto de perfil, sesiones por navegador, cierre remoto y alertas. El consentimiento para edad, altura, limitaciones, medidas y fotos de evolución es opcional. Estos registros se cifran con AES-256-GCM y el panel no los muestra. **Mi cuenta → Privacidad** permite retirarlos de la base activa. Al eliminar una cuenta de socia se conserva la facturación y un identificador que bloquea registrar el mismo correo. Las copias anteriores siguen su propia retención.
- **Permisos y actividad.** Administración gestiona contenido, invitaciones, membresías, precios, descuentos, mensajes, accesos y pagos. El registro conserva las últimas 500 solicitudes de escritura en la API administrativa, con autor, fecha, operación y estado HTTP. Es una ayuda operativa que puede perder eventos si falla la escritura. En producción el acceso de administración y edición exige un código por correo de seis cifras, válido cinco minutos y con cinco intentos. Para probarlo en local configura `ADMIN_2FA=true`.
- **Finanzas.** El gráfico muestra USD por fecha UTC, restando devoluciones completas cuando se registran y antes de comisiones e impuestos. La recompra cuenta dos o más pagos sin reembolso, incluidos cambios de plan. La cancelación cuenta bajas manuales. Ambas tasas históricas usan como base las cuentas existentes con algún pago sin devolución. La caducidad natural queda fuera de las bajas. El archivo Excel contiene información personal en una instancia real. Restringe su distribución.
- **Asistente.** Sin consentimiento, sin credenciales, ante fallos o al agotar la cuota se mantiene la guía local. `AI_DAILY_LIMIT` controla los intentos externos por cuenta y día UTC, con 15 por defecto. Con permiso se comparte la consulta, hasta cuatro preguntas previas, preferencias, objetivo, lugar, nivel, equipo, programas y un resumen de actividad. Se excluyen los campos de medidas, fotos y limitaciones. Evita introducir datos sensibles en texto libre. Los avisos sobre síntomas y urgencias son orientativos y requieren revisión profesional.

| Plan | Vigencia | USD provisionales | Equipos iniciales |
| --- | --- | ---: | ---: |
| Evolutivo | 2 meses | 49 | 2 |
| Constante | 6 meses | 119 | 4 |
| Imparable | Pago único, sin vencimiento automático | 500 | 7 |

Se verifica el correo antes de pagar. La activación exige confirmación firmada del proveedor, comprobación del cobro y aprobación manual desde Pagos. Una denegación requiere motivo y no realiza una devolución. La URL de retorno solo actualiza el estado. Los planes temporales se renuevan manualmente y conservan el tiempo pendiente. El límite nuevo se aplica al aprobar. Cambiar un plan activo desde Usuarios reinicia el plazo hoy, requiere motivo y no cobra la diferencia. Los precios y los equipos se editan desde el panel.

### Respaldo y recuperación

Ejecuta los comandos desde un entorno privado con las escrituras detenidas y la carpeta `data/` creada. Trabajan sobre la base normal, separada de la demo.

1. En el origen ejecuta `npm run backup -- data/copia.xqp`. Usa un nombre nuevo. El archivo cifrado incluye cuentas, historial de pagos, catálogo, imágenes y actividad. Se excluyen sesiones, códigos de acceso, enlaces de verificación y recuperación, cola de correo, archivos públicos y vídeos externos.
2. Guarda la copia fuera del servidor y la clave por separado. Para restaurar, configura el destino vacío y la misma clave **antes del primer arranque**. Ejecuta `npm run restore -- data/copia.xqp`. El proceso rechaza un destino con datos de la aplicación.
3. Comprueba cuentas, permisos, mediciones, imágenes y pagos antes de admitir tráfico. Vuelve a solicitar los enlaces de acceso pendientes y revisa correos pendientes en el origen. Esta herramienta manual carga la copia en memoria. Para producción programa los respaldos del proveedor, fija retención y ensaya restauraciones periódicas.

## Roadmap de publicación y traslado

- Para conservar ediciones de la demo alojada, definir PREVIEW_MODE=true en el origen y usar un entorno de destino sin prefijo. Para ediciones locales, antes del primer arranque del destino ejecutar `npm run migrate` con origen local o `MONGODB_URI`, destino `MIGRATION_URI` y `MIGRATION_DB` vacía. Copia y verifica catálogo e imágenes, sin cuentas, sesiones ni cobros. Los archivos de `public/` viajan con Git. Los vídeos permanecen en Stream y requieren volver a vincularse al cambiar de cuenta. Para trasladar producción completa usar una copia de respaldo cifrada de MongoDB, restaurarla en una base aislada y validar usuarios, cobros y permisos antes de mover el dominio.
- Configurar Stripe para el país de la empresa, portal de clientes y webhook `/api/stripe/webhook` con `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `payment_intent.payment_failed` y `charge.refunded`. Definir las dos claves de Stripe y habilitar `SALES_ENABLED=true` primero con claves de prueba. Las devoluciones completas desde el panel requieren además `REFUNDS_ENABLED=true`. El acceso se recalcula al confirmar el evento firmado de reembolso. Probar cobros, recibos, recuperación, renovación, devoluciones y correos. Revisar en Stripe los reembolsos parciales, fallidos o pendientes antes de habilitar operaciones reales. La tarea de avisos se ejecuta cada 15 minutos con servidor activo. En alojamiento suspendible usar un proceso programado con `npm run mail` o un servicio permanente.
- Añadir `CF_ACCOUNT_ID` y `CF_STREAM_TOKEN`. Subir vídeos privados desde el panel hasta 200 MB. Para archivos mayores usar la carga reanudable del proveedor y pegar el ID con URL firmadas obligatorias. Verificar reproducción y renovación de tokens de diez minutos en Safari y Android. La marca dinámica y el bloqueo de descarga directa dificultan la copia. No existe garantía contra capturas ni grabaciones.
- Configurar `OPENAI_API_KEY` y `OPENAI_MODEL` si se usará IA. Se requiere consentimiento desde el chat. Validar respuestas de riesgo, privacidad, textos legales, políticas de reembolso, límites de Imparable y revisión profesional de ejercicios y nutrición antes de abrir ventas. Probar en equipos físicos iOS y Android, revisar accesibilidad y carga, ensayar fallos de servicios y completar una revisión de seguridad. Para crecer, separar historiales y catálogo en colecciones paginadas, distribuir los límites de peticiones y enviar la auditoría a un registro con retención independiente. Después, retos, comunidad, clases en vivo y aplicación nativa sobre la API.

## Diseño

### Versión 2 · Rama `frontend-v2`

La portada admite deslizamiento horizontal y tiene un avance de las tres modalidades. La navegación se compacta al bajar. Las tarjetas aparecen al entrar en pantalla y el pase Imparable lleva el degradado coral. En **Mi progreso**, pulsa uno de los siete días para consultar sus sesiones y minutos. El asistente flotante conserva la conversación al cerrar y reabrir en la misma página. El movimiento respeta la preferencia del sistema de reducir animaciones. La demo de esta rama tiene su propia memoria temporal y credenciales independientes.

Fotografía cinematográfica, navegación flotante, blanco, carbón y coral `#fc5f2b`. Inter Tight e IBM Plex Mono alojadas en el sitio. El coral destaca las acciones principales. La cabecera y las imágenes de modalidades se sustituyen en **Administración → Inicio y mensajes**. Las fotos de portada, gimnasio, filosofía y acceso corresponden al book de Allyson Ariza.

La imagen de la corredora en los programas es una imagen generada. Las demás fotografías son provisionales de [Pexels](https://www.pexels.com/license/), identificables por el nombre numérico de cada archivo. Los avances sin audio de `public/avances/` combinan clips de Pexels 6286157, 6286164, 4753950, 4754032, 3195395, 7876574 y 7877140. Sustituir por material propio autorizado antes de la campaña. Las licencias de paquetes y fuentes se reúnen en `dist/licencias.txt` al compilar.
