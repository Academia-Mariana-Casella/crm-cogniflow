# Semana 4 — Optimización Financiera y Seguridad en Integraciones de IA

**Bootcamp Fullstack + IA · Manual de clase**
Proyecto de referencia: CogniFlow (clasificación de leads con Claude, semana 3)

---

## 0. Objetivo de la clase

Hoy no agregamos features nuevas de IA: **hacemos que la integración que ya funciona sea segura y sostenible en el tiempo.** Tres preguntas guían la clase:

1. Si esta app estuviera en producción hoy, ¿alguien podría robarse mi API key?
2. Si mañana tengo 10.000 usuarios, ¿cuánto me cuesta por mes?
3. ¿Estoy pagando por respuestas que ya calculé antes?

**Entregable de hoy:** sistema simulado de cobro/control de tokens por usuario + dashboard de consumo financiero de IA, integrado a CogniFlow.

---

## 1. Gestión, rotación y seguridad de API Keys en producción

### 1.1 Teoría

- **La key vive solo en el backend.** Nunca en el bundle de frontend, nunca en un `fetch` desde el navegador. Si el frontend necesita "usar IA", llama a *tu* backend, y es tu backend el que llama a Anthropic.
- **`.env` vs `.env.example`:** el `.env.example` se commitea con claves vacías o dummy, como documentación de qué variables hacen falta. El `.env` real **nunca** se commitea — tiene que estar en `.gitignore`.
- **Rotación de keys:** cambiar la key periódicamente o ante un evento disparador:
  - Sospecha de leak (aparece en un log, un commit, una captura de pantalla compartida).
  - Un colaborador con acceso deja el equipo.
  - Se detecta consumo anómalo (alguien la está usando sin permiso).
  - Rotación programada (buena práctica, ej. cada 90 días en apps sensibles).
- **Cómo rotar sin downtime:** generar la key nueva → actualizar la variable de entorno en el servidor → confirmar que el deploy nuevo funciona → recién ahí revocar la key vieja desde la consola del proveedor.
- **Mínimo privilegio:** separar keys por entorno (dev / staging / prod). Así un bug en desarrollo no consume el presupuesto de producción, y si se filtra la key de dev el daño es acotado.
- **Gestión en producción real:** un `.env` en el servidor es aceptable para un proyecto de este tamaño, pero en una empresa se usa un **secret manager** (AWS Secrets Manager, HashiCorp Vault, o las env vars gestionadas de Railway/Render/Vercel). La diferencia clave: un secret manager audita *quién* accedió a *qué* secreto y *cuándo*, y permite rotar sin tocar código. Un archivo plano no.

### 1.2 Ejemplo real: lo que CogniFlow ya hace bien (y lo que hay que vigilar)

Bien hecho — la key nunca sale del backend:

```js
// backend/src/config/anthropic.js
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

dotenv.config();

const anthropic = new Anthropic(); // toma ANTHROPIC_API_KEY del entorno, nunca hardcodeada
export default anthropic;
```

Punto de atención — el logger global loguea el body completo de cada response:

```js
// backend/src/app.js
app.use((req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    console.log(`[backend] ${req.method} ${req.originalUrl} -> ${res.statusCode}`, JSON.stringify(body));
    return originalJson(body);
  };
  next();
});
```

Esto no filtra la API key, pero es el lugar perfecto para preguntarle a la clase: **¿qué otra cosa sensible podría terminar en estos logs?** (tokens de sesión, `chat_history` de un lead, emails, contraseñas si algún endpoint las devolviera por error). Regla general: en producción, loguear con criterio — nunca el body completo sin filtrar.

### 1.3 Ejercicio en clase (10 min)

Que cada alumno audite su propio repo:

1. `git log --all -p -- '*.env'` → ¿alguna vez se commiteó un `.env` real, aunque después se haya borrado? (si aparece, la key sigue expuesta en el historial y hay que rotarla, borrar el archivo no alcanza).
2. Confirmar que `backend/.gitignore` incluye `.env`.
3. Revisar `backend/.env.example` → ¿están documentadas todas las variables que el código realmente usa, sin valores reales?

---

## 2. Ingeniería de costos de IA

### 2.1 Cómo se cobra

Los modelos de lenguaje cobran por **tokens**, no por request ni por palabra:

- **Input tokens:** todo lo que le mandás al modelo (system prompt + historial + la pregunta).
- **Output tokens:** lo que el modelo genera como respuesta.
- Un token ronda ~4 caracteres en inglés; en español suele ser un poco menos eficiente (más tokens para el mismo texto).
- Cada modelo tiene un precio distinto por cada 1M de tokens de input y de output. Como referencia de orden de magnitud (los precios exactos cambian — siempre confirmar en la página oficial de pricing de Anthropic antes de hacer cálculos reales con la clase):

| Modelo | Costo relativo | Uso típico |
|---|---|---|
| Haiku | El más barato | Tareas simples y de alto volumen (clasificación, extracción) |
| Sonnet | Intermedio | Balance costo/calidad para la mayoría de tareas |
| Opus | El más caro | Razonamiento complejo, baja frecuencia |

### 2.2 Ya lo están midiendo (sin saberlo)

CogniFlow ya guarda todo lo necesario para calcular costos reales:

```js
// backend/src/services/classification.js
return {
  temperature: result.temperature,
  confidence: result.confidence,
  reasoning: result.reasoning,
  tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
  modelUsed: response.model, // 'claude-haiku-4-5'
};
```

```sql
-- backend/src/db/migrations/003_create_classifications.sql
tokens_used INTEGER NOT NULL,
model_used VARCHAR(50) NOT NULL,
```

Lo único que falta para tener costo en dólares es multiplicar `tokens_used` por el precio del `model_used` correspondiente — eso es exactamente el entregable de hoy.

> **Nota didáctica:** hoy suman `input_tokens + output_tokens` en un solo número. Para calcular costo con precisión hay que guardarlos **por separado**, porque el input y el output tienen precios distintos. Buen momento para discutir con la clase si vale la pena migrar la tabla.

### 2.3 Estrategias de optimización (todas ya presentes o discutibles en el código actual)

| Estrategia | Dónde se ve en CogniFlow | Efecto |
|---|---|---|
| Elegir el modelo más barato que alcance | `MODEL = 'claude-haiku-4-5'` para una tarea de clasificación simple | Evita pagar precio de Sonnet/Opus por una tarea que Haiku resuelve igual de bien |
| Acotar el contexto de entrada | `chat_history.slice(-3)` — solo los últimos 3 mensajes | Menos input tokens por llamada |
| Limitar la salida | `max_tokens: 300` | Pone un techo duro al costo de output por llamada |
| Output estructurado (JSON schema) | `output_config.format: json_schema` en vez de pedir texto libre | El modelo no "piensa en voz alta" ni agrega relleno — respuesta corta y parseable |
| Prompt caching nativo | *(no implementado aún)* — el `SYSTEM_PROMPT` es idéntico en cada llamada | Candidato ideal para marcar como cacheable: se paga mucho menos por ese bloque en llamadas sucesivas |
| No repetir llamadas para el mismo input | *(el objetivo del bloque 3)* | Evita pagar dos veces por la misma respuesta |

### 2.4 Ejercicio en clase (15 min)

Con datos reales de la tabla `classifications`:

```sql
SELECT model_used, SUM(tokens_used) AS total_tokens, COUNT(*) AS llamadas
FROM classifications
GROUP BY model_used;
```

Pedirles que busquen el precio oficial vigente del modelo usado y calculen: costo total gastado hasta ahora, costo promedio por clasificación, y proyección mensual si cada usuario clasifica 50 leads/día.

---

## 3. Caching de respuestas recurrentes

### 3.1 Dos tipos de caching que NO son lo mismo

Este es el punto que más se confunde — vale la pena remarcarlo explícitamente en clase.

**A) Prompt caching nativo (del lado de Anthropic)**

- Cachea el **procesamiento** de un bloque de tokens de entrada que se repite entre llamadas (por ejemplo, un `system` prompt idéntico).
- Funciona por **coincidencia exacta de prefijo**: si cambia una sola palabra dentro del bloque marcado como cacheable, es cache miss completo de ese bloque — no hay coincidencia parcial.
- Por eso la técnica es poner lo que **nunca cambia** antes del punto de corte (`cache_control`), y lo que **varía por request** después.
- Ahorra costo de input tokens repetidos, pero **el modelo igual genera una respuesta nueva cada vez**. No garantiza la misma salida.
- Tiene un TTL corto (minutos) — si no se usa, expira y hay que recachear.

**B) Caching de aplicación (response caching) — el que van a construir hoy**

- Antes de llamar a la API, preguntar: "¿ya tengo un resultado guardado para este input exacto, y sigue siendo válido?"
- Si sí → devolver el resultado guardado, **cero llamadas a Anthropic, cero costo, cero variabilidad**.
- Si no → llamar a la API y guardar el resultado para la próxima vez.

| | Prompt caching (Anthropic) | Response caching (aplicación) |
|---|---|---|
| Qué cachea | El procesamiento de tokens de entrada repetidos | La respuesta final completa |
| Quién lo implementa | El proveedor (vos solo marcás el breakpoint) | Ustedes, en su propio backend |
| ¿La respuesta es idéntica? | No necesariamente — el modelo vuelve a generar | Sí, es literalmente la misma respuesta guardada |
| ¿Ahorra 100% del costo de esa llamada? | No, ahorra parte (el input cacheado) | Sí, si hay cache hit no se llama a la API |

### 3.2 Patrón cache-aside (el que van a implementar)

```
1. Llega un pedido de clasificar lead X
2. Buscar: ¿existe una clasificación reciente para lead X en la tabla `classifications`,
   generada DESPUÉS del último cambio en su chat_history?
3. Si existe y sigue vigente → devolverla, no llamar a la API
4. Si no existe o el lead cambió → llamar a Anthropic, guardar el resultado nuevo
```

Elementos a definir con la clase:

- **Clave de cache:** ¿qué identifica a "el mismo input"? Acá, `lead_id` + un hash o timestamp del `chat_history` usado.
- **Invalidación:** ¿cuándo un resultado cacheado deja de servir? Si `chat_history` cambió después de la última clasificación, el cache es inválido — no importa cuánto tiempo pasó.
- **TTL opcional:** además de invalidar por cambio de datos, puede tener sentido un vencimiento por tiempo (ej. no confiar en una clasificación de hace 30 días aunque el lead no haya cambiado).
- **Dónde vive el cache:** para este proyecto, la tabla `classifications` ya existente puede actuar como cache — no hace falta Redis ni infraestructura nueva. Buena discusión de "no sobre-ingenierizar": la solución más simple que cumple el objetivo es la correcta acá.

### 3.3 Pseudocódigo de referencia

```js
async function classifyLeadWithCache(lead) {
  const cached = await findRecentClassification(lead.id, lead.chat_history);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  const fresh = await classifyLead(lead); // llamada real a Anthropic
  await saveClassification(lead.id, fresh);
  return { ...fresh, fromCache: false };
}
```

El campo `fromCache` no es un detalle menor: es lo que después alimenta el dashboard financiero (cuántas llamadas se evitaron = cuánto se ahorró).

---

## 4. Entregable de la semana

### 4.1 Sistema simulado de cobro/control de tokens

Requisitos mínimos:

- Tabla de precios por modelo (puede ser un objeto de configuración en el backend, no hace falta una tabla nueva en la DB si el equipo no la necesita).
- Cálculo de costo real en USD a partir de `tokens_used` + `model_used` de cada fila de `classifications`.
- Una **cuota simulada** por usuario (ej. "10.000 tokens gratis por mes"): al superarla, la app debe avisar o bloquear nuevas clasificaciones — a elección de cada equipo, pero tiene que ser una decisión consciente y visible para el usuario, no un límite silencioso.

### 4.2 Dashboard de consumo financiero de IA

Requisitos mínimos:

- Endpoint nuevo en el backend que agregue consumo por usuario (reusar el patrón de `classify.js` y `pool.query` ya existente):

```sql
SELECT user_id, DATE(created_at) AS dia, model_used,
       SUM(tokens_used) AS tokens, COUNT(*) AS llamadas
FROM classifications
WHERE user_id = $1
GROUP BY user_id, dia, model_used
ORDER BY dia DESC;
```

- Vista en el frontend (mismo patrón de hooks + páginas que `useLeadsPage.ts` / `LeadsPage.tsx`) que muestre:
  - Consumo de tokens y costo estimado por día.
  - Progreso contra la cuota simulada.
  - Idealmente, cuántas llamadas se evitaron gracias al cache (ahorro directo).

### 4.3 Checklist de aceptación

- [ ] `.env` real no está en el repo ni en el historial de git
- [ ] `.env.example` documenta todas las variables sin valores reales
- [ ] Cada clasificación nueva revisa el cache antes de llamar a la API
- [ ] El cache se invalida correctamente si el lead cambió
- [ ] Existe un cálculo de costo en USD, no solo tokens crudos
- [ ] Existe una cuota simulada con aviso o bloqueo al superarla
- [ ] El dashboard muestra consumo real de la base de datos, no datos mockeados

---

## 5. Glosario rápido

- **Token:** unidad mínima de texto que procesa el modelo (no es una palabra).
- **Input / output tokens:** tokens de lo que se manda vs. lo que el modelo devuelve; se cobran distinto.
- **Prompt caching:** optimización del proveedor que evita reprocesar un bloque de input repetido.
- **Response caching:** guardar la respuesta final de la aplicación para no repetir la llamada a la API.
- **Cache-aside:** patrón donde la aplicación consulta el cache antes de ir a la fuente de verdad (acá, la API de IA).
- **Rotación de keys:** reemplazar una credencial vigente por una nueva sin interrumpir el servicio.
- **Mínimo privilegio:** dar a cada credencial solo el alcance y presupuesto que necesita, ni más.
