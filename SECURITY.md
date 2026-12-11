# Security Policy

## Threat model

The application is a static site with no backend. Data (projects, entries, settings and, optionally, an API key) is stored in each person's browser local storage.

Threats considered:

| Threat | Vector |
|---|---|
| Injected code execution (XSS) | Chat text, project names, imported files |
| Prompt injection | Messages that try to change the assistant's purpose or extract information |
| Tampered files | `.xlsx` or `.json` files crafted to exhaust memory or alter settings |
| Formula injection | CSV cells that Excel would interpret as formulas |
| Clickjacking | Embedding the application in an iframe on another site |
| Data exfiltration | Sending data or the API key to third parties |
| Cost abuse | Excessive use of the API key in advanced mode |

## Controls

### Content Security Policy

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:;
connect-src https://api.anthropic.com; form-action 'none'; base-uri 'none';
object-src 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'self'
```

- No inline scripts or styles, so `unsafe-inline` is not needed.
- No `eval` or equivalents.
- The only allowed network connection is the Anthropic API.
- The application loads no third-party resources (fonts, libraries or CDNs).

### Rendering

All dynamic content is inserted with `textContent` or as text nodes (`src/core/dom.js`). `innerHTML` is never used with data.

### Input validation

- `src/core/schema.js` validates every setting, project and entry when loaded from storage, imported or edited. Out-of-range values are replaced with defaults.
- `src/core/text.js` strips control, invisible and bidirectional characters, and limits the length of each field.

### File import

| Limit | Value |
|---|---|
| `.xlsx` or `.csv` size | 10 MB |
| Uncompressed `.xlsx` size | 40 MB (measured during decompression, not as declared in the file) |
| Rows read | 20,000 |
| `.json` backup size | 5 MB |
| Projects per import | 1,000 |
| Entries per backup | 100,000 |

The `.xlsx` reader (`src/io/xlsx.js`) is custom. It reads only the first sheet and the shared strings, and caps the number of archive entries it reads at 2,000. The sheet path declared in the workbook is used only if it contains no `..` and only safe characters; otherwise the default sheet path is used.

### Conversation

`src/chat/guard.js` rejects messages that try to change the assistant's behavior, reveal instructions or credentials, or contain HTML tags. Those messages are not processed.

### Advanced mode (optional)

Off by default. When enabled:

- Notes are sent delimited as data, with an explicit statement that they are not instructions. The `<` and `>` characters are removed so the delimiter cannot be closed.
- The response is validated field by field: only projects from the local list, hours between 0 and 24, and length-bounded text are accepted.
- One request is processed at a time, with a maximum of 15 requests every 10 minutes.
- The key must match the `sk-ant-…` format. By default it is kept in `sessionStorage` and cleared when the tab closes. It is stored in `localStorage` only if the person chooses so.
- The key is never included in exports.

### Export

Text cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return are prefixed with an apostrophe so Excel does not evaluate them as formulas. This protection is a setting and is on by default.

### Clickjacking

GitHub Pages does not allow setting the `frame-ancestors` header. To cover this, the application checks at startup whether it is running inside an iframe and, if so, shows a message and does not start.

## Known limitations

- Local storage data is not encrypted. Anyone with access to the browser session can read it.
- Dictation depends on the browser's speech recognition service, which may process audio outside the device depending on the browser.
- The security policy is set through a `<meta>` tag, which does not support the `frame-ancestors` or `report-uri` directives.

## Reporting a vulnerability

Use the **Report a vulnerability** option in the repository's **Security** tab, which creates a private report. Do not disclose vulnerabilities in public issues.

---

<details>
<summary><strong>Español</strong></summary>

<br>

# Política de seguridad

## Modelo de amenazas

La aplicación es un sitio estático sin backend. Los datos (proyectos, registros, configuración y, opcionalmente, una clave de API) se guardan en el almacenamiento local del navegador de cada persona.

Las amenazas consideradas son:

| Amenaza | Vector |
|---|---|
| Ejecución de código inyectado (XSS) | Texto del chat, nombres de proyectos, archivos importados |
| Inyección de instrucciones | Mensajes que intentan cambiar el propósito del asistente o extraer información |
| Archivos manipulados | `.xlsx` o `.json` diseñados para agotar memoria o alterar la configuración |
| Inyección de fórmulas | Celdas del CSV que Excel interpretaría como fórmulas |
| Clickjacking | Inserción de la aplicación en un iframe de otro sitio |
| Exfiltración de datos | Envío de datos o de la clave de API a terceros |
| Abuso de costo | Uso excesivo de la clave de API en la interpretación avanzada |

## Controles

### Política de seguridad de contenido

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:;
connect-src https://api.anthropic.com; form-action 'none'; base-uri 'none';
object-src 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'self'
```

- No hay scripts ni estilos en línea, por lo que no se requiere `unsafe-inline`.
- No se usa `eval` ni equivalentes.
- La única conexión de red permitida es la API de Anthropic.
- La aplicación no carga recursos de terceros (fuentes, librerías ni CDN).

### Renderizado

Todo el contenido dinámico se inserta con `textContent` o como nodos de texto (`src/core/dom.js`). No se usa `innerHTML` con datos.

### Validación de entradas

- `src/core/schema.js` valida cada ajuste, proyecto y registro al cargarlo del almacenamiento, al importarlo y al editarlo. Los valores fuera de rango se reemplazan por los predeterminados.
- `src/core/text.js` elimina caracteres de control, invisibles y de dirección bidireccional, y limita la longitud de cada campo.

### Importación de archivos

| Límite | Valor |
|---|---|
| Tamaño de `.xlsx` o `.csv` | 10 MB |
| Tamaño descomprimido de `.xlsx` | 40 MB (medido durante la descompresión, no según lo declarado en el archivo) |
| Filas leídas | 20 000 |
| Tamaño de respaldo `.json` | 5 MB |
| Proyectos por importación | 1 000 |
| Registros por respaldo | 100 000 |

El lector de `.xlsx` (`src/io/xlsx.js`) es propio. Solo lee la primera hoja y los textos compartidos, y limita a 2 000 las entradas del archivo que lee. La ruta de la hoja declarada en el libro solo se usa si no contiene `..` y solo tiene caracteres seguros; si no, se usa la ruta predeterminada.

### Conversación

`src/chat/guard.js` rechaza los mensajes que intentan modificar el comportamiento del asistente, revelar instrucciones o credenciales, o que contienen etiquetas HTML. Esos mensajes no se procesan.

### Interpretación avanzada (opcional)

Desactivada por defecto. Cuando se activa:

- Las notas se envían delimitadas como datos y se declara de forma explícita que no son instrucciones. Se eliminan los caracteres `<` y `>` para impedir que se cierre el delimitador.
- La respuesta se valida campo por campo: solo se aceptan proyectos de la lista local, horas entre 0 y 24 y textos de longitud acotada.
- Se procesa una consulta a la vez, con un máximo de 15 consultas cada 10 minutos.
- La clave debe tener el formato `sk-ant-…`. Por defecto se guarda en `sessionStorage` y se borra al cerrar la pestaña. Solo se guarda en `localStorage` si la persona lo indica.
- La clave nunca se incluye en las exportaciones.

### Exportación

Las celdas de texto que comienzan con `=`, `+`, `-`, `@`, un tabulador o un retorno de carro se prefijan con un apóstrofo para que Excel no las evalúe como fórmulas. Esta protección es un ajuste y viene activada por defecto.

### Clickjacking

GitHub Pages no permite definir la cabecera `frame-ancestors`. Para cubrir este caso, la aplicación comprueba al iniciar si se ejecuta dentro de un iframe y, de ser así, muestra un mensaje y no arranca.

## Limitaciones conocidas

- Los datos del almacenamiento local no están cifrados. Cualquier persona con acceso a la sesión del navegador puede leerlos.
- El dictado depende del servicio de reconocimiento de voz del navegador, que según el navegador puede procesar el audio fuera del equipo.
- La política de seguridad se define con una etiqueta `<meta>`, que no admite las directivas `frame-ancestors` ni `report-uri`.

## Reportar una vulnerabilidad

Usa la opción **Report a vulnerability** de la pestaña **Security** del repositorio, que crea un reporte privado. No publiques vulnerabilidades en issues abiertos.

</details>
