# Semana 6 — Deploy a Producción, Agentes Autónomos y Cierre del Bootcamp

**Bootcamp Fullstack + IA · Manual de clase (última clase)**
Proyecto de referencia: CogniFlow (cada alumno con su propia implementación de las semanas 3–5)

---

## 0. Objetivo de la clase

Hoy no se agrega ninguna feature de la que dependa el entregable final. El objetivo único e innegociable es:

> **Cada alumno se va con una URL pública, funcionando, que puede poner en su portafolio y mandarle a un reclutador esta misma noche.**

Todo lo demás (agentes autónomos, RAG) se da hoy como **cierre teórico** — para que sepan qué sigue después del bootcamp — no como código que tenga que quedar funcionando antes de las 3 horas.

**Regla de la clase:** si a mitad del Bloque 2 alguien no deployó todavía, no se sigue agregando features — se prioriza sin excepción que esa persona salga con el MVP en producción. Un proyecto local perfecto pero no deployado es peor resultado que un proyecto deployado con una feature menos.

**Entregable de hoy:** CogniFlow en producción, bajo una URL pública, con auth + leads + clasificación con IA funcionando end-to-end contra la base de datos real.

---

## 1. Bloque 1 (45 min) — Concepto y Arquitectura de Producción

### 1.1 Qué cambia entre "corre en mi máquina" y "corre en producción"

Preguntas guía para abrir la clase:

1. Si cierro mi laptop, ¿mi app sigue funcionando para otra persona?
2. ¿De dónde saca la base de datos en producción, si hoy es la de mi máquina?
3. ¿Todas las variables de entorno que uso en local están documentadas, o algunas "las sé de memoria"?

Tres piezas que hoy viven en tu laptop y en producción tienen que vivir en **servicios separados**:

| Pieza | En tu máquina hoy | En producción |
|---|---|---|
| Backend (Node/Express) | `npm run dev`, puerto local | Servicio siempre encendido (Railway, Render) |
| Base de datos (PostgreSQL) | Postgres local o Docker | Base de datos gestionada (Railway Postgres, Render Postgres, Supabase) |
| Frontend (React build) | Vite dev server con hot-reload | Build estático (`npm run build`) servido por un CDN/static host |

El **frontend en producción no es un servidor** — es un conjunto de archivos HTML/CSS/JS estáticos generados por `vite build`, que se suben a un hosting de archivos estáticos. El **backend sí es un proceso siempre corriendo**, porque necesita mantener la conexión a la base de datos y responder requests en cualquier momento.

### 1.2 El punto que rompe más despliegues: variables de entorno

Todo lo que hoy vive en el `.env` local tiene que existir en el panel de configuración del servicio de hosting — nadie sube el archivo `.env`, se configuran las mismas variables como "Environment Variables" en la plataforma. El ejercicio más valioso de este bloque es que cada alumno lea su propio `.env.example` línea por línea y se pregunte, para cada variable: "¿esto en producción vale lo mismo, o tiene que cambiar?"

Casos típicos que cambian entre entorno local y producción:

- `DATABASE_URL` → la va a generar automáticamente el servicio de base de datos en la nube, no es la misma que en local.
- `FRONTEND_URL` (para CORS) → deja de ser `http://localhost:5173` y pasa a ser la URL pública real del frontend deployado.
- `JWT_SECRET` → si en algún momento se usó un valor de ejemplo o débil, **hoy es el momento de generar uno fuerte y nuevo para producción** (no reusar el de desarrollo).
- Cualquier `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` → misma key o una de producción separada, según lo que se decidió en la semana 4 (mínimo privilegio por entorno).
- **`AI_PROVIDER` (o el nombre que cada uno le puso en la semana 5): éste es el que más se olvida.**

### 1.3 El gotcha de hoy: Ollama no existe en la nube gratuita

Quien construyó en la semana 5 el interruptor nube/local tiene que resolver algo importante **antes** de deployar: Ollama corre como un proceso en la máquina de cada alumno. Railway o Render (en el plan gratuito) no te dan un servidor con GPU/RAM dedicada corriendo Ollama 24/7 de forma gratuita — así que **el modelo local no está disponible en producción** a menos que alguien lo despliegue aparte (fuera del alcance de hoy).

Decisión a tomar en clase, explícita, con cada alumno que tenga el switch: **en producción, forzar `AI_PROVIDER=cloud` (o el valor equivalente) como variable de entorno**, para que la app use siempre la API paga cuando está deployada. El código no cambia — la decisión se toma únicamente seteando la variable de entorno correcta en el panel del hosting. Buen momento para remarcar por qué se construyó ese switch como configuración y no como código hardcodeado: exactamente para este escenario.

### 1.4 CORS y dominios en producción

El frontend deployado va a tener un dominio distinto al del backend deployado (por ejemplo, `cogniflow-front.onrender.com` vs `cogniflow-back.onrender.com`). Repasar en 2 minutos:

- El backend tiene que aceptar ese dominio nuevo en su configuración de CORS (`FRONTEND_URL` apuntando a la URL real del frontend en producción).
- El frontend tiene que apuntar sus llamadas `fetch`/`axios` a la URL real del backend en producción, no a `localhost` (normalmente vía una variable `VITE_API_URL` o similar, definida en tiempo de build).
- Si usan cookies para el JWT (`cookie-parser`, `credentials: true`), en producción hace falta HTTPS para que el navegador las acepte con `Secure` — casi todos los hostings gratuitos ya dan HTTPS automático, pero es la primera cosa a revisar si el login "funciona en local y no en producción".

---

## 2. Bloque 2 (90 min) — Live Deploy y Debugging en Caliente

Este es el bloque central de la clase. Formato: el mentor deploya su propia versión en vivo mientras cada alumno replica el mismo paso a paso sobre su repo, y el mentor circula para destrabar.

### 2.1 Elegir dónde deployar cada pieza

El backend (proceso siempre encendido + base de datos) va a **Railway** o **Render** — cualquiera de los dos sirve, la clase no depende de cuál elija cada alumno.

Para el **frontend** (build estático de Vite), la recomendación depende de qué se eligió para el backend, para minimizar la cantidad de paneles/proveedores distintos que cada alumno tiene que aprender a manejar en las 3 horas de hoy:

| Backend elegido | Frontend recomendado | Por qué |
|---|---|---|
| **Render** | **Render (Static Site)** | Mismo proveedor, mismo login, mismo dashboard — menos superficie de error al debuggear en vivo |
| **Railway** | **Vercel** | Railway no tiene un producto de "static site" tan pulido como el de Render/Vercel; Vercel detecta Vite automáticamente y el deploy es prácticamente sin configuración |

Alternativa válida en cualquier caso: **Netlify** (misma simplicidad y gratuidad que Vercel). No es necesario que todos los alumnos usen el mismo proveedor — lo importante es que cada uno minimice la cantidad de paneles distintos que tiene que operar hoy.

### 2.2 Orden recomendado (no saltear el orden — cada paso depende del anterior)

1. **Base de datos primero.** Crear la base de datos gestionada (Railway Postgres / Render Postgres / Supabase) y correr las migraciones existentes contra ella (`node backend/src/db/migrate.js` o el script equivalente de cada proyecto, apuntando a la `DATABASE_URL` de producción).
2. **Backend segundo.** Deployar el servicio de Express, conectado a la base de datos ya creada. Configurar ahí todas las variables de entorno del punto 1.2. Confirmar que responde con un `GET /health` (o el endpoint de salud equivalente) antes de seguir.
3. **Frontend tercero.** Hacer `npm run build` apuntando al backend ya deployado (no antes — si el frontend se buildea antes de tener la URL del backend, hay que rebuildear después).
4. **Prueba end-to-end.** Registrarse, loguearse, cargar un lead, clasificarlo con IA, ver el resultado — todo contra la URL pública, no contra local.

### 2.3 Checklist de troubleshooting en vivo

Errores esperables y cómo diagnosticarlos (pedirle a cada alumno que primero intente resolverlo con su propio asistente de IA, pegando el mensaje de error real y preguntando *dónde* está el problema antes de tocar código a ciegas):

| Síntoma | Causa probable |
|---|---|
| Frontend carga pero ningún request funciona | `VITE_API_URL` (o equivalente) sigue apuntando a `localhost` — hay que rebuildear el frontend después de fijar la variable |
| Error de CORS en la consola del navegador | `FRONTEND_URL` en el backend no coincide exactamente con el dominio real del frontend deployado (incluyendo `https://` y sin `/` final) |
| Backend "crashea" al iniciar en el hosting | Falta una variable de entorno que el código espera sin valor por defecto — revisar logs del servicio, casi siempre dicen exactamente cuál |
| Login funciona en Postman pero no en el navegador | Cookies no llegan por falta de HTTPS o configuración de `sameSite`/`secure` en el `cookie-parser` |
| Clasificación de IA falla en producción pero funciona en local | La `ANTHROPIC_API_KEY` (u otra) no se configuró en el panel del hosting, o el switch de la semana 5 está apuntando a Ollama, que no existe en producción (ver 1.3) |
| Migraciones no corrieron / tablas no existen | Hay que correr el script de migración manualmente una vez, apuntando explícitamente a la `DATABASE_URL` de producción |

### 2.4 Qué NO hacer hoy

- No refactorizar código "ya que estamos". Cualquier cambio de lógica se hace después, con la app ya deployada y funcionando como red de seguridad.
- No intentar deployar Ollama en la nube. Fuera de alcance para un MVP gratuito de hoy.
- No compartir la `ANTHROPIC_API_KEY` real en el chat de la clase ni en pantalla compartida al pegar variables de entorno — recordar el punto de la semana 4 sobre exposición de keys.

---

## 3. Bloque 3 (45 min) — Cierre Teórico: Agentes Autónomos y RAG + Code Review Final

Con el MVP ya en producción (objetivo cumplido), este bloque es conceptual: adelantar hacia dónde sigue el camino después del bootcamp, sin exigir que quede implementado hoy.

### 3.1 Agentes autónomos y tareas en segundo plano (concepto, no implementación)

Hasta ahora, toda la IA en CogniFlow se dispara porque un usuario hizo clic en algo (cargó un lead, pidió clasificarlo). Un **agente autónomo** es lo opuesto: un proceso que se activa solo, según una condición o un horario, sin que nadie lo apriete.

- **Cron job:** una tarea programada que corre a intervalos fijos (ej. "cada noche a las 3am, reclasificar todos los leads que cambiaron en las últimas 24hs"). En Node, se implementa con librerías como `node-cron`, o directamente como un *scheduled job* del hosting (Railway/Render tienen soporte nativo para "cron jobs" como servicio separado del backend web).
- **Diferencia con un endpoint normal:** un endpoint espera un request HTTP; un cron job se dispara solo, típicamente ejecuta una función y no le responde a nadie — el resultado queda en la base de datos o dispara una notificación.
- **Ejemplo aplicado a CogniFlow:** un job nocturno que recorra leads sin clasificar hace más de X horas y los clasifique en batch con el proveedor más barato (conectando con la discusión de costos de la semana 4).

### 3.2 RAG (Retrieval-Augmented Generation) — introducción práctica

Preguntas guía:

1. Hoy, si le preguntás algo a la IA sobre un lead, ¿de dónde saca lo que sabe? (Solo de lo que le mandás en el prompt.)
2. ¿Qué pasaría si quisieras que responda basándose en un documento de 50 páginas que no entra en un prompt?

RAG resuelve exactamente eso, en tres pasos:

1. **Indexar:** cortar documentos largos en fragmentos (`chunks`), convertir cada fragmento en un vector numérico (`embedding`) que representa su significado, y guardarlo en un almacén vectorial.
2. **Recuperar (Retrieve):** cuando llega una pregunta, convertirla también en un embedding y buscar los fragmentos guardados más "parecidos" semánticamente (no por palabra exacta, por significado).
3. **Generar (Generate):** mandarle a la IA solo esos fragmentos relevantes + la pregunta, en vez de mandarle todo el documento — la IA responde basada en información real, no en lo que "recuerda" de su entrenamiento.

No hace falta infraestructura pesada para probar el concepto: Postgres con la extensión `pgvector` permite guardar embeddings en la misma base de datos que ya están usando, sin sumar un servicio nuevo — buena mención de cierre para quien quiera seguir extendiendo el proyecto después del bootcamp.

### 3.3 Code review final (el resto del bloque)

Recorrer, con cada alumno, su URL pública real:

- Confirmar que el flujo completo (registro → login → cargar lead → clasificar → ver resultado) funciona sin abrir la consola de errores.
- Revisar en conjunto un aspecto de su código que se destaque (bueno o mejorable) — cierre personalizado, no genérico.
- Confirmar que el repo en GitHub está actualizado y el README documenta cómo correr el proyecto y qué hace, para que sirva como pieza de portafolio real.

---

## 4. Checklist de aceptación del bootcamp (entregable final)

- [ ] La app tiene una URL pública (frontend) accesible desde cualquier red, no solo la del alumno
- [ ] El backend responde en producción y está conectado a una base de datos en la nube (no a la local)
- [ ] Registro y login funcionan end-to-end contra la URL pública
- [ ] Cargar un lead y clasificarlo con IA funciona end-to-end contra la URL pública
- [ ] Si existe el switch nube/local de la semana 5, en producción está forzado a proveedor en la nube
- [ ] Ninguna API key real quedó expuesta en el frontend, en el repo, ni en pantalla durante la clase
- [ ] El repositorio de GitHub está actualizado y tiene un README que explica el proyecto

---

## 5. Glosario rápido

- **Build estático:** archivos HTML/CSS/JS generados por `vite build`, listos para servir sin un proceso de servidor corriendo detrás.
- **Hosting gestionado (Railway/Render/Supabase):** plataforma que corre tu backend o tu base de datos por vos, sin que administres el servidor.
- **Variables de entorno de producción:** la misma idea que el `.env` local, pero configuradas en el panel del hosting — nunca subiendo el archivo.
- **CORS:** mecanismo del navegador que bloquea requests entre dominios distintos salvo que el servidor los autorice explícitamente.
- **Cron job:** tarea programada que se ejecuta sola, a intervalos fijos, sin que un usuario la dispare.
- **Embedding:** representación numérica del significado de un texto, usada para buscar por similitud semántica en vez de coincidencia exacta.
- **RAG (Retrieval-Augmented Generation):** patrón donde la IA responde basándose en fragmentos de documentos recuperados en el momento, en vez de solo lo que "sabe" de su entrenamiento.
- **pgvector:** extensión de PostgreSQL que permite guardar y buscar embeddings dentro de la misma base de datos relacional.
