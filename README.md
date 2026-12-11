<p align="center">
  <img src="assets/img/logo.svg" alt="ioA" height="56">
</p>

<h1 align="center">Time Tracker</h1>

<p align="center">
  Tired of reporting your hours one by one? It helps you write them better, without forgetting anything.
</p>


<p align="center">
  <a href="#features">Features</a> · <a href="#quick-start">Quick start</a> · <a href="#architecture">Architecture</a> · <a href="#deploy-to-github-pages">Deploy</a> · <a href="#tests">Tests</a> · <a href="#security">Security</a> · <a href="#license">License</a>
</p>

---

Registro de horas is a web application for tracking time day by day and exporting it in the format each organization requires. Describe your day by text or voice; the application identifies activities, projects and durations, asks for anything missing, and saves the entry.

Everything runs in the browser. There is no backend or database, and data stays on the device of the person using the application.

## Features

- Local Spanish parsing of durations, dates and projects, with no external services.
- Guided questions with quick-reply options when information is missing.
- Configurable CSV export: separator, date format, columns and the content of each column.
- Project import from `.xlsx` or `.csv` files.
- Voice input and output through the Web Speech API.
- Daily reminder as a calendar event (`.ics`) or a browser notification.
- History with filters, totals by day and by project, and inline editing.
- Full JSON backup and configuration export for sharing.
- Optional advanced mode using the Anthropic API with your own key (off by default).

## Requirements

- A modern browser (Chrome, Edge, Firefox or Safari).
- Python 3, to serve the application locally and run the end-to-end tests.
- Node.js, to run the unit tests.

## Quick start

```bash
git clone https://github.com/jduchit/time-tracker.git
cd time-tracker
python3 -m http.server 8080
```

Open <http://localhost:8080>. The application uses ES modules, which browsers load only over HTTP; opening `index.html` directly (`file://`) does not work.

## Architecture

The application is written in JavaScript using native ES modules, with no build step. Each file declares its imports and exports, and the browser resolves them directly.

| Folder | Responsibility |
|---|---|
| `src/core/` | State, schema and validation, storage, event bus, utilities |
| `src/domain/` | Operations on projects and entries |
| `src/parser/` | Interpretation of durations, dates and activities |
| `src/io/` | CSV, `.xlsx` reading, import, backup, iCalendar |
| `src/services/` | Advanced mode, voice, reminders |
| `src/chat/` | Conversation engine, commands, questions, view |
| `src/ui/` | Today, History, Projects and Settings views |

Domain modules do not know about the interface. When data changes, they publish an event on the bus (`core/events.js`), and the views update by subscribing to it. This avoids circular dependencies between layers.

## Deploy to GitHub Pages

1. In **Settings → Pages**, select **Source: GitHub Actions**.
2. Push to `main`.

The workflow runs the tests and, if they pass, publishes only `index.html`, the manifest, `assets/` and `src/`. Tests and documentation are not part of the site.

## Tests

Unit tests (parser and text helpers, no dependencies to install):

```bash
node --test
```

End-to-end tests:

```bash
pip install -r requirements-dev.txt
python -m playwright install chromium
pytest
```

The end-to-end tests start a local server and cover loading under the security policy, rejection of injection attempts, data sanitization, text interpretation, the full conversation flow, export, and responsive layout.

## Security

See [SECURITY.md](SECURITY.md) for the threat model, the controls in place, and how to report a vulnerability.

## License

Released under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

- Allowed: use, copy, modify and distribute the code for noncommercial purposes, such as personal use, study, hobby projects, and use by educational, charitable or public organizations.
- Not allowed: selling it or using it commercially without permission from the author.
- Redistribution: keep the [NOTICE](NOTICE) file and a copy of the license.
- Warranty: the software is provided as is, without warranty.

The license text in [LICENSE](LICENSE.md) is the only legally binding version.

---

<details>
<summary><strong>Español</strong></summary>

<br>

<h1 align="center">Registro de horas</h1>

<p align="center">
  ¿Cansado de reportar tus horas una por una? Te ayuda a redactarlas mejor, sin olvidar nada.
</p>

<p align="center">
  <a href="#características">Características</a> · <a href="#inicio-rápido">Inicio rápido</a> · <a href="#arquitectura">Arquitectura</a> · <a href="#despliegue-en-github-pages">Despliegue</a> · <a href="#pruebas">Pruebas</a> · <a href="#seguridad">Seguridad</a> · <a href="#licencia">Licencia</a>
</p>

---

Registro de horas es una aplicación web para llevar el registro diario de tiempo y exportarlo en el formato que requiere cada organización. Puedes describir tu jornada por texto o por voz; la aplicación identifica actividades, proyectos y duraciones, pregunta lo que falte y guarda el registro.

Todo se ejecuta en el navegador. No hay backend ni base de datos, y los datos permanecen en el equipo de quien usa la aplicación.

## Características

- Interpretación local en español de duraciones, fechas y proyectos, sin servicios externos.
- Preguntas guiadas con respuestas rápidas cuando falta información.
- Exportación CSV configurable: separador, formato de fecha, columnas y contenido de cada columna.
- Importación de proyectos desde archivos `.xlsx` o `.csv`.
- Entrada y salida de voz mediante la Web Speech API.
- Recordatorio diario como evento de calendario (`.ics`) o notificación del navegador.
- Historial con filtros, totales por día y por proyecto, y edición en línea.
- Respaldo completo en JSON y exportación de configuración para compartir.
- Modo avanzado opcional con la API de Anthropic, usando una clave propia (desactivado por defecto).

## Requisitos

- Un navegador moderno (Chrome, Edge, Firefox o Safari).
- Python 3, para servir la aplicación en local y ejecutar las pruebas end to end.
- Node.js, para ejecutar las pruebas unitarias.

## Inicio rápido

```bash
git clone https://github.com/jduchit/time-tracker.git
cd time-tracker
python3 -m http.server 8080
```

Abre <http://localhost:8080>. La aplicación usa módulos ES, que el navegador solo carga por HTTP; abrir `index.html` directamente (`file://`) no funciona.

## Arquitectura

La aplicación está escrita en JavaScript con módulos ES nativos, sin paso de compilación. Cada archivo declara sus importaciones y exportaciones, y el navegador las resuelve directamente.

| Carpeta | Responsabilidad |
|---|---|
| `src/core/` | Estado, esquema y validación, almacenamiento, bus de eventos, utilidades |
| `src/domain/` | Operaciones sobre proyectos y registros |
| `src/parser/` | Interpretación de duraciones, fechas y actividades |
| `src/io/` | CSV, lectura de `.xlsx`, importación, respaldo e iCalendar |
| `src/services/` | Modo avanzado, voz y recordatorios |
| `src/chat/` | Motor de conversación, comandos, preguntas y vista |
| `src/ui/` | Vistas Hoy, Historial, Proyectos y Configuración |

Los módulos de dominio no conocen la interfaz. Cuando cambian los datos, publican un evento en el bus (`core/events.js`) y las vistas se actualizan al suscribirse. Así se evitan dependencias circulares entre capas.

## Despliegue en GitHub Pages

1. En **Settings → Pages**, elige **Source: GitHub Actions**.
2. Haz push a `main`.

El workflow ejecuta las pruebas y, si pasan, publica solo `index.html`, el manifiesto, `assets/` y `src/`. Las pruebas y la documentación no forman parte del sitio.

## Pruebas

Pruebas unitarias (intérprete y utilidades de texto, sin instalar dependencias):

```bash
node --test
```

Pruebas end to end:

```bash
pip install -r requirements-dev.txt
python -m playwright install chromium
pytest
```

Las pruebas end to end levantan un servidor local y cubren la carga bajo la política de seguridad, el rechazo de inyecciones, el saneamiento de datos, la interpretación de texto, el flujo completo de conversación, la exportación y el diseño responsive.

## Seguridad

Consulta [SECURITY.md](SECURITY.md) para el modelo de amenazas, los controles aplicados y cómo reportar una vulnerabilidad.

## Licencia

Publicado bajo la [PolyForm Noncommercial License 1.0.0](LICENSE.md).

- Permitido: usar, copiar, modificar y distribuir el código con fines no comerciales, como uso personal, estudio, proyectos de hobby y uso en organizaciones educativas, benéficas o públicas.
- No permitido: venderlo o usarlo con fines comerciales sin permiso de la autora.
- Redistribución: conservar el archivo [NOTICE](NOTICE) y una copia de la licencia.
- Garantía: el software se entrega tal cual, sin garantías.

El texto de [LICENSE](LICENSE.md), en inglés, es la única versión con validez legal.

</details>
