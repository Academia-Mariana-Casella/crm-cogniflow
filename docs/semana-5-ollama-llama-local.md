# Semana 5 — Implementación de Modelos de Código Abierto Locales (Ollama/Llama)

**Bootcamp Fullstack + IA · Manual de clase**
Proyecto de referencia: CogniFlow (clasificación de leads con una API en la nube, semanas 3–4)

---

## 0. Objetivo de la clase

Hasta ahora, CogniFlow piensa con **una sola IA, que vive en la nube de un proveedor externo.** Cada clasificación de lead sale de tu servidor, cruza internet, la procesa una empresa externa, y vuelve. Hoy le agregamos un segundo cerebro: uno que corre **en tu propia máquina**, sin salir nunca de tu red.

Tres preguntas guían la clase:

1. ¿Qué pasa con los datos de un lead (nombre, teléfono, historial de chat) cuando se los mando a una API externa?
2. Si mi empresa tiene miles de clasificaciones por día, ¿ese costo por token se puede evitar?
3. ¿Un modelo "gratis" que corre en mi máquina es realmente comparable en calidad?

**Entregable de hoy:** un interruptor lógico en CogniFlow que permite alternar, con un clic, entre procesar la clasificación de leads con la **API en la nube** (la que ya tenés) o con **Ollama corriendo un modelo local (Llama u otro)**.

---

## 1. Por qué existe la IA local (y cuándo importa)

### 1.1 Las dos ventajas reales

**Privacidad / soberanía del dato.** Cuando llamás a una API en la nube, el contenido de tu prompt (en CogniFlow: nombre del lead, teléfono, el chat completo) sale de tu infraestructura y pasa por servidores de un tercero. Para la mayoría de las apps eso es aceptable. Pero hay industrias donde **no** lo es, o donde está directamente regulado:

- **Banca y fintech:** datos financieros de clientes, sujetos a regulación (en Argentina, por ejemplo, normas del BCRA sobre protección de datos; en otros países, GDPR, HIPAA para salud, etc.).
- **Salud:** historias clínicas, diagnósticos.
- **Legal:** contratos confidenciales, estrategias de litigio.
- **Cualquier empresa con cláusulas de confidencialidad estrictas con sus propios clientes.**

Con un modelo local, el dato **nunca sale de tu servidor.** No hay proveedor externo que lo procese, no hay tránsito por internet, no hay que confiar en la política de retención de datos de un tercero. Esto no es "más seguro" en un sentido abstracto — es una respuesta directa a la pregunta "¿quién más ve este dato?".

**Costo marginal cero.** Una API en la nube cobra por token, para siempre, por cada llamada. Un modelo local tiene costo de **infraestructura** (la máquina, el server, quizás una GPU) pero una vez que esa inversión está hecha, **clasificar un lead más no cuesta un centavo extra.** Si tu volumen es alto y constante, en algún punto el costo fijo de tener tu propio servidor es más barato que seguir pagando por token indefinidamente.

### 1.2 El trade-off honesto

Nada de esto es gratis en otro sentido — vale la pena decirlo en clase para no venderlo como bala de plata:

| | API en la nube | Modelo local (Ollama) |
|---|---|---|
| Calidad de respuesta | Generalmente superior (modelos de frontera, muy grandes) | Depende del modelo elegido; modelos chicos razonan peor |
| Costo | Variable, por token, crece con el uso | Fijo (la máquina/servidor), no crece con el uso |
| Privacidad | El dato sale de tu infraestructura | El dato nunca sale de tu red |
| Velocidad | Depende de la red y de la carga del proveedor | Depende **100%** del hardware donde corre |
| Mantenimiento | Cero — el proveedor lo opera | Vos sos responsable de tener el servidor levantado, actualizado, con el modelo cargado |
| Requisito de hardware | Ninguno (solo internet) | RAM/GPU suficiente para el modelo elegido |

La decisión real casi nunca es "nube o local para siempre" — es **"¿qué proceso de mi app necesita cuál de las dos cosas?"** Por eso el entregable de hoy es un interruptor, no un reemplazo total.

---

## 2. Instalar y correr Ollama

[Ollama](https://ollama.com) es el runtime que hace por los modelos open source lo que Docker hace por los contenedores: los descarga, los corre localmente, y expone una API estándar para hablarles — sin que tengas que lidiar con Python, CUDA, ni configurar el modelo a mano.

### 2.1 Instalación

- **Windows / Mac:** descargar el instalador desde ollama.com e instalar como cualquier programa.
- **Linux:** `curl -fsSL https://ollama.com/install.sh | sh`

Una vez instalado, Ollama corre como un servicio en segundo plano y expone una API local en:

```
http://localhost:11434
```

### 2.2 Descargar y correr un modelo

```bash
ollama pull llama3.2:1b   # descarga el modelo (una sola vez)
ollama run llama3.2:1b    # lo corre en modo chat interactivo por consola
```

`ollama list` muestra los modelos que ya tenés descargados. `ollama rm <modelo>` lo borra si necesitás liberar espacio.

### 2.3 Elegir el modelo según tu RAM

Esto es lo más importante de la sección práctica, y lo que más se ignora: **un modelo que "no entra" en RAM no anda lento, directamente no anda** (el sistema empieza a usar swap/disco y se cuelga, o el proceso muere).

La regla práctica: la RAM que necesita un modelo cuantizado (formato por defecto de Ollama, `Q4`) es aproximadamente **igual al tamaño en disco del modelo**, más el sistema operativo y lo que ya tengas abierto (navegador, VS Code, etc.). Como piso de seguridad: dejá **1.5–2 GB libres** para todo lo demás.

| Modelo (Ollama) | Parámetros | Tamaño aprox. (Q4) | ¿Entra con 4 GB de RAM total? |
|---|---|---|---|
| `qwen2.5:0.5b` | 0.5B | ~400 MB | Sí, con margen |
| `tinyllama` | 1.1B | ~640 MB | Sí |
| `llama3.2:1b` | 1B | ~1.3 GB | Sí, ajustado — cerrar todo lo demás |
| `qwen2.5:1.5b` | 1.5B | ~1 GB | Sí, ajustado |
| `gemma2:2b` | 2B | ~1.6 GB | Al límite, no recomendado si hay algo más abierto |
| `phi3.5` | 3.8B | ~2.2 GB | No recomendado con 4 GB totales |
| `mistral` / `llama3.1:8b` | 7–8B | ~4.7 GB | No — necesita 8 GB+ de RAM libre |

**Para el alumno con 4 GB de RAM:** el objetivo no es correr "el mejor" modelo, es correr **uno que funcione de manera estable.** Recomendación concreta:

1. Empezar con `llama3.2:1b` (mantiene el nombre "Llama" de la consigna y es el mejor balance calidad/tamaño en ese rango).
2. Si se cuelga la máquina o tarda demasiado, bajar a `qwen2.5:1.5b` o `tinyllama`.
3. Como último recurso, `qwen2.5:0.5b` — va a responder peor, pero corre en casi cualquier máquina y sirve igual para probar el circuito completo (nube vs. local, el interruptor, la medición de rendimiento).

No hace falta cambiar de herramienta — Ollama corre estos modelos exactamente igual que Llama 3 grande. Lo único que cambia es qué modelo le pedís que descargue.

---

## 3. Consumir Ollama desde el backend de Node.js

> **Nota:** cada uno programó CogniFlow con su propia IA, así que el código de cada alumno es distinto — nombres de archivos, estructura de carpetas, cómo está armada la llamada a la IA en la nube. Por eso esta sección no asume ningún archivo en particular. El primer paso, siempre, es pedirle a tu propia IA que **lea tu propio código** y te diga dónde está lo que buscamos, antes de pedirle que cambie nada.

### 3.1 La API de Ollama

Ollama expone un endpoint HTTP muy parecido en espíritu al de cualquier API de IA en la nube. Con el paquete oficial `ollama` (npm):

```js
import ollama from 'ollama';

const response = await ollama.chat({
  model: 'llama3.2:1b',
  messages: [
    { role: 'system', content: 'Sos un asistente que clasifica leads...' },
    { role: 'user', content: 'Nombre: Juan. Mensaje: "quiero más info del plan premium"' },
  ],
});

console.log(response.message.content);
```

Muy probablemente tu llamada actual a la API en la nube tiene una forma parecida: le mandás un `model`, un rol/`system`, y una lista de `messages`, y te devuelve una respuesta de texto (o JSON, si se lo pedís). La forma de *hablarle* a un modelo en la nube y a uno local es, a propósito, casi idéntica — por eso el interruptor de hoy es viable sin reescribir toda la lógica de negocio, sea cual sea la forma en que tu IA la haya escrito.

### 3.2 El problema típico (aplica sin importar cómo programaste tu proyecto)

Es muy probable que, en tu código, la llamada al proveedor de IA en la nube esté **escrita directamente adentro** de la función que clasifica el lead (o la que sea que use IA). No es un error tuyo — es lo normal cuando se construye una sola integración y nadie pidió que fuera intercambiable. Pero significa que hoy no existe ninguna capa intermedia que diga "elegí un proveedor y después llamalo": el código de negocio y el código que habla con la nube son la misma cosa.

Para tener un interruptor real, **primero hay que crear esa capa que hoy no existe.** Este es el verdadero trabajo de la clase, y es un patrón de diseño con nombre: se llama **Strategy** (o "patrón proveedor/adapter") — la idea de tener una interfaz común ("clasificame este lead") con implementaciones intercambiables por detrás (una habla con la nube, otra habla con Ollama).

### 3.3 Cómo se lo pedís a la IA (esto es lo que hoy aprendemos)

Ustedes no van a escribir este refactor a mano — se lo van a pedir a su asistente de IA, sobre **su propio código**. La diferencia entre un buen resultado y uno mediocre no está en el modelo que usen, está en **cómo estructuran el pedido.** Un buen prompt para una tarea de código tiene, en este orden:

1. **Que la IA investigue primero.** No le describas vos de memoria cómo está armado tu proyecto — pedile que busque y te confirme dónde está la llamada actual a la IA en la nube antes de proponer nada. Así el plan se basa en tu código real, no en una suposición.
2. **Objetivo concreto y verificable:** no "hacé que ande con Ollama también", sino un criterio que se pueda chequear al final.
3. **Restricciones explícitas:** qué patrón seguir, qué NO romper (ej. "el endpoint que ya uso para clasificar tiene que seguir devolviendo el mismo formato de respuesta que hoy").
4. **Pedile el plan antes que el código.** Para cambios que tocan la arquitectura, primero pedí que proponga el enfoque en texto, revisalo vos, y recién después pedí la implementación. Esto evita que la IA tome una decisión de diseño importante (como el nombre de la interfaz, o dónde vive el switch) sin que vos la hayas validado.
5. **Formato de iteración:** decile explícitamente que vaya archivo por archivo si el cambio es grande, en vez de tirar todo de una.

### 3.4 Prompts sugeridos (ejercicio guiado)

Estos son puntos de partida — adaptalos, no los copies literal. La idea es que vean la estructura, no que memoricen el texto. Ninguno nombra un archivo específico a propósito: es la IA la que tiene que encontrarlos en tu proyecto.

**Prompt 1 — pedir que investigue tu propio código, todavía sin diseñar nada:**

> Quiero agregarle a mi proyecto la posibilidad de clasificar leads usando un modelo local con Ollama, además de la API en la nube que ya uso. Antes de proponer nada: buscá en mi backend dónde está hoy la llamada a la IA en la nube (el archivo o los archivos involucrados) y contame cómo está armada esa integración ahora mismo — qué recibe, qué le manda al proveedor, qué devuelve.

**Prompt 2 — pedir el diseño, no el código todavía:**

> Ya entendiste cómo está armada mi integración actual. Quiero poder alternar entre esa API en la nube y un modelo local corriendo con Ollama, controlado por una variable de entorno (por ejemplo `AI_PROVIDER=cloud` o `AI_PROVIDER=local`), sin tener que tocar la lógica de clasificación cada vez que cambio de proveedor.
>
> Proponeme un diseño antes de escribir código: qué archivos nuevos harías, qué interfaz común usarías entre los dos proveedores, y cómo decidiría el código existente cuál usar. Explicame el enfoque primero, todavía no implementes nada.

**Prompt 3 — una vez que aprobaste el diseño, pedir la implementación de a partes:**

> Me convence el enfoque. Empecemos por el archivo de configuración de Ollama, siguiendo el mismo estilo que ya usás para configurar el proveedor en la nube (mismo patrón de export, mismo uso de variables de entorno vía `.env`). El modelo a usar tiene que ser configurable por variable de entorno también, con `llama3.2:1b` como valor por defecto. Todavía no toques la lógica de clasificación.

**Prompt 4 — la pieza de la interfaz común:**

**Versión A: con patrón de diseño**

> Ahora aplicá el patrón de diseño Strategy para poder switchear entre los dos proveedores (nube y Ollama). Mostrame primero slo la firma de esa función compartida antes de implementrala

**Versión B: sin patrón pero explicando la idea de desacoplamiento.**

> Ahora creá la capa que decide qué proveedor usar según `AI_PROVIDER`. Los dos proveedores (nube y Ollama) tienen que exponer la misma función, con la misma forma de entrada y salida, para que el resto del código no necesite saber cuál está usando por detrás. Mostrame primero solo la firma de esa función compartida antes de implementarla.

**Prompt 5 — recién ahora, integrar:**

> Perfecto. Ahora modificá la función de clasificación para que use esta capa nueva en vez de llamar directo al cliente de la nube. El endpoint que expone la clasificación tiene que seguir devolviendo exactamente el mismo formato de respuesta que antes — no cambies el contrato con el frontend.

**Prompt de troubleshooting (para cuando algo falla):**

> Ollama no me está respondiendo / tarda mucho / tira error de conexión al puerto 11434. Ayudame a diagnosticar: ¿cómo confirmo que el servicio de Ollama está corriendo, que el modelo está descargado, y que mi código le está pegando a la URL correcta?

---

## 4. Evaluación de rendimiento: nube vs. local

### 4.1 Qué medir

No alcanza con "se siente más lento" — hay que medir tres cosas concretas, para cada proveedor, sobre el mismo conjunto de leads de prueba:

- **Latencia total:** milisegundos desde que se envía el request hasta que llega la respuesta completa.
- **Velocidad de generación:** tokens por segundo (si el modelo local es más lento generando, se nota más cuanto más larga sea la respuesta pedida — otra razón para pedir `max_tokens` chico, como ya hace CogniFlow).
- **Calidad de la clasificación:** ¿el modelo local llega a la misma categoría/confianza que el de la nube para el mismo lead? Esto es más subjetivo — armen una rúbrica simple (ej. "coincide / coincide parcialmente / no coincide") sobre 10 leads de ejemplo.

### 4.2 Ejercicio en clase

1. Tomar 10 leads de prueba (pueden reusar el CSV de ejemplo del proyecto).
2. Clasificarlos con el proveedor en la nube, guardando tiempo de respuesta.
3. Clasificarlos con Ollama (el modelo que les haya andado según su RAM), guardando tiempo de respuesta.
4. Completar una tabla: lead | categoría (nube) | categoría (local) | ¿coinciden? | tiempo nube | tiempo local.
5. Discusión grupal: ¿para esta tarea específica (clasificar leads), la diferencia de calidad justifica el costo de la nube? ¿Cambiaría la respuesta si la tarea fuera más compleja (ej. redactar una respuesta completa al cliente en vez de solo clasificar)?

---

## 5. Entregable de la semana: el interruptor

### 5.1 Requisitos mínimos

- Capa de proveedor (Strategy/adapter) que separa "clasificar un lead" de "con qué IA se clasifica" — sin esto, no hay interruptor real, solo un `if` desparramado por el código.
- Configuración de Ollama en el backend, equivalente en estructura a la de la API en la nube que ya existe.
- Un mecanismo para alternar el proveedor **sin reescribir código cada vez** — como mínimo, una variable de entorno; como objetivo ideal (para cumplir el "con un clic" de la consigna), un toggle visible en la app (ej. en una pantalla de configuración) que cambie el proveedor en caliente, sin reiniciar el servidor.
- El formato de respuesta hacia el frontend tiene que ser idéntico sin importar qué proveedor respondió — el frontend no debería enterarse de cuál se usó.
- Guardar qué proveedor/modelo generó cada clasificación (si tu proyecto ya registra el modelo usado en cada semana anterior, seguí ese mismo patrón), para poder auditar después qué se clasificó con qué.

### 5.2 Checklist de aceptación

- [ ] Ollama está instalado y corriendo un modelo apropiado para el hardware del equipo
- [ ] Existe una función/interfaz común que ambos proveedores implementan
- [ ] La lógica de clasificación no llama a ningún SDK de proveedor directamente, solo a la capa de abstracción
- [ ] Cambiar de proveedor no requiere tocar la lógica de negocio, solo la configuración
- [ ] La respuesta al frontend tiene el mismo formato sin importar el proveedor usado
- [ ] Queda registrado en la base de datos qué proveedor/modelo generó cada clasificación
- [ ] Se hizo la comparación de rendimiento (sección 4) con datos reales, no supuestos

---

## 6. Glosario rápido

- **Ollama:** runtime que descarga, corre y expone modelos open source localmente a través de una API HTTP simple.
- **Modelo cuantizado (Q4, etc.):** versión comprimida de un modelo que reduce la precisión numérica de sus parámetros para que ocupe menos RAM/disco, a cambio de una pérdida leve de calidad.
- **Parámetros (ej. "1B", "7B"):** tamaño del modelo. Más parámetros generalmente implica mejor razonamiento, pero más RAM/cómputo necesario.
- **Inferencia local:** el proceso de generar una respuesta con un modelo corriendo en tu propio hardware, sin llamar a un servicio externo.
- **Patrón Strategy / adapter:** diseño donde una interfaz común tiene varias implementaciones intercambiables (acá: "clasificar un lead" implementado una vez para la nube y otra vez para Ollama).
- **Costo marginal:** el costo de procesar *una unidad más* de trabajo. En la nube es mayor a cero (cada token cuesta); en un modelo local ya pagado, es prácticamente cero.
- **Tokens por segundo:** medida de velocidad de generación de un modelo — cuántos tokens de respuesta produce por segundo de cómputo.
