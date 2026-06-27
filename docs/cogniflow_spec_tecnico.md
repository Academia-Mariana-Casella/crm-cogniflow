# CogniFlow Enterprise — Spec Técnico Completo

## Bootcamp Fullstack \+ IA | 6 Semanas

---

## 1\. VISIÓN DEL PRODUCTO

**Qué es:** Una plataforma de automatización de ventas inteligente que recibe datos de leads, clasifica su "temperatura" con IA, genera mensajes personalizados según esa clasificación, y los envía por email o WhatsApp. Todo lo guarda, aprende y mejora.

**Para quién:** Equipos de ventas pequeños/medianos que necesitan automatizar el seguimiento de leads sin perder personalización.

**Por qué:** Porque enviar el mismo mensaje a todos los leads es ineficiente. Clasificar manualmente es lento. CogniFlow resuelve eso en segundos con IA, economizando tokens y dinero.

---

## 2\. ARQUITECTURA TÉCNICA

### Stack

- **Frontend:** React 18 \+ Vite \+ Tailwind \+ Shadcn/UI  
- **Backend:** Node.js 20 \+ Express \+ Passport.js (auth)  
- **DB:** PostgreSQL 15  
- **IA:** OpenAI (GPT-4o Mini) \+ Anthropic (Claude 3.5 Sonnet) \+ Ollama (Llama 2/Mistral local)  
- **Email:** Resend.com (SMTP gratis \+ real, 100 emails/día en desarrollo)  
- **WhatsApp:** Links wa.me (sin Twilio, más simple)  
- **Deploy:** Railway o Render (gratuito para MVP)

---

## 3\. MODELO DE DATOS

### Tablas PostgreSQL

#### 1\. **users**

id (uuid, PK)

email (varchar, unique)

password\_hash (varchar)

name (varchar)

company\_name (varchar)

avatar\_url (varchar, nullable)

created\_at (timestamp)

updated\_at (timestamp)

#### 2\. **leads**

id (uuid, PK)

user\_id (uuid, FK → users)

name (varchar)

email (varchar)

phone (varchar, nullable)

company (varchar)

chat\_history (json) \-- últimos 5 mensajes del cliente

raw\_data (json) \-- cualquier metadata que subió el usuario

source (varchar) \-- "manual", "csv", "api"

created\_at (timestamp)

updated\_at (timestamp)

#### 3\. **classifications**

id (uuid, PK)

lead\_id (uuid, FK → leads)

user\_id (uuid, FK → users)

temperature (enum: "cold", "warm", "hot")

confidence (float 0-1) \-- qué tan segura está la IA

reasoning (text) \-- por qué la clasificó así (para debugging)

tokens\_used (int) \-- para tracking de costos

model\_used (varchar) \-- "gpt4o-mini", "claude-sonnet", "ollama-llama2"

created\_at (timestamp)

#### 4\. **message\_templates**

id (uuid, PK)

user\_id (uuid, FK → users)

temperature (enum: "cold", "warm", "hot")

channel (enum: "email", "whatsapp", "both")

template\_text (text)

variables (json) \-- ej: \["{{lead\_name}}", "{{company}}"\]

created\_at (timestamp)

updated\_at (timestamp)

#### 5\. **sent\_messages**

id (uuid, PK)

lead\_id (uuid, FK → leads)

classification\_id (uuid, FK → classifications)

template\_id (uuid, FK → message\_templates)

channel (enum: "email", "whatsapp")

content\_sent (text)

recipient (varchar) \-- email o número de teléfono

status (enum: "pending", "sent", "failed", "clicked")

sent\_at (timestamp)

error\_message (varchar, nullable)

#### 6\. **human\_notes**

id (uuid, PK)

lead\_id (uuid, FK → leads)

user\_id (uuid, FK → users)

note\_text (text)

feedback\_on\_classification (enum: "correct", "incorrect\_cold", "incorrect\_warm", "incorrect\_hot")

created\_at (timestamp)

#### 7\. **api\_logs**

id (uuid, PK)

user\_id (uuid, FK → users)

api\_provider (varchar) \-- "openai", "anthropic", "ollama"

prompt\_tokens (int)

completion\_tokens (int)

total\_tokens (int)

cost\_usd (decimal 10,6)

response\_time\_ms (int)

created\_at (timestamp)

---

## 4\. FLUJO PRINCIPAL

### Diagram en palabras:

1\. Usuario inicia sesión

2\. Sube un CSV con leads (o carga manualmente)

3\. Sistema parsea los datos

4\. Por cada lead:

   a. Extrae el chat\_history (contexto)

   b. Envía un PROMPT a IA (con costo optimizado)

   c. IA responde con JSON: { temperature, confidence, reasoning }

   d. Guarda en DB (classification)

5\. Para cada clasificación:

   a. Busca el template correspondiente (cold/warm/hot)

   b. Inyecta variables (nombre, empresa, etc.)

   c. Envía por email o WhatsApp

   d. Guarda en sent\_messages

6\. Usuario puede ver:

   a. Dashboard con resumen (X hot, Y warm, Z cold)

   b. Lista de leads con clasificación

   c. Historial de mensajes enviados

   d. Costo total de APIs gastado

---

## 5\. DECISIONES DE IA Y OPTIMIZACIÓN DE COSTOS

### Lógica: ¿Cuándo usar API paga vs. Ollama?

**Escenario 1: Chat complejo, mucho contexto**

- Usuario: "Tengo 500 leads, quiero clasificarlos hoy"  
- Decisión: Usar Ollama (local, $0)  
- Razón: Es batch processing, no es urgente, la calidad de Llama 2 es suficiente para clasificar

**Escenario 2: Chat corto, clasificación rápida**

- Usuario: "Acaba de llegar un nuevo lead, clasificalo ahora"  
- Decisión: Usar GPT-4o Mini ($0.00015 por 1K tokens)  
- Razón: Es en vivo, necesita velocidad, la inversión es mínima

**Escenario 3: Generar respuesta personalizada**

- Usuario: "Genera el email para este lead hot"  
- Decisión: Usar Claude 3.5 Sonnet ($0.001 por 1K input tokens)  
- Razón: Necesita creatividad y coherencia, vale la pena

### Optimización de Tokens (Estrategia clave del bootcamp)

**El prompt para clasificar:**

❌ **MAL (muchos tokens):**

Analiza este lead completo:

Nombre: Juan Pérez

Email: juan@empresa.com

Teléfono: \+541234567890

Empresa: Empresa XYZ

Ubicación: Buenos Aires

Descripción: Vende productos de software

Historial de mensajes: \[50 líneas de chat\]

Productos que miró: \[lista larga\]

Fecha de última interacción: hace 3 días

Notas previas del equipo: \[párrafos\]

¿Cuál es su temperatura de venta?

✅ **BIEN (optimizado):**

Lead: Juan Pérez | Empresa XYZ | últimos 3 mensajes: \[RESUMIDOS EN 2 LÍNEAS\]

Temperatura: cold/warm/hot. Confianza: 0-1. JSON.

**El beneficio:**

- Primer prompt: \~150 tokens  
- Segundo prompt: \~40 tokens  
- Ahorro: 73% menos tokens \= 73% menos costo

---

## 6\. ENDPOINTS DE API (Backend)

### Auth

- `POST /auth/register` → Crear usuario  
- `POST /auth/login` → Login con JWT  
- `POST /auth/logout` → Logout

### Leads

- `GET /leads` → Listar todos (del usuario logueado)  
- `POST /leads` → Crear uno  
- `POST /leads/bulk` → Cargar CSV  
- `PUT /leads/:id` → Editar  
- `DELETE /leads/:id` → Eliminar

### Classifications

- `POST /classify/single` → Clasificar un lead (elige API automáticamente)  
- `POST /classify/batch` → Clasificar múltiples (elige Ollama)  
- `GET /classifications/:lead_id` → Historial de clasificaciones

### Messages

- `GET /templates/:temperature` → Templates para cold/warm/hot  
- `POST /templates` → Crear template  
- `POST /send` → Enviar mensaje a un lead  
- `POST /send/batch` → Enviar a múltiples  
- `GET /sent-messages` → Historial

### Analytics

- `GET /dashboard` → Resumen (X hot, Y warm, Z cold, $spent)  
- `GET /api-costs` → Cuánto gastaste en APIs

---

## 7\. FLUJO DE IA CON STRUCTURED OUTPUTS

### Prompt \+ Schema para Clasificación

**System Prompt:**

Eres un experto en sales. Clasifica leads por temperatura de venta.

\- cold: sin interés, primera vez contactándose

\- warm: mostró interés, posible cliente

\- hot: está listo para comprar, urgencia alta

Responde SOLO en JSON válido.

**User Prompt:**

Lead: {{lead\_name}}

Empresa: {{company}}

Últimas interacciones: {{chat\_summary}}

Clasifica su temperatura y explica por qué.

**Response Schema (JSON Schema):**

{

  "type": "object",

  "properties": {

    "temperature": {

      "type": "string",

      "enum": \["cold", "warm", "hot"\]

    },

    "confidence": {

      "type": "number",

      "minimum": 0,

      "maximum": 1

    },

    "reasoning": {

      "type": "string",

      "maxLength": 200

    }

  },

  "required": \["temperature", "confidence", "reasoning"\]

}

**API Call (OpenAI con Structured Output):**

const response \= await openai.chat.completions.create({

  model: "gpt-4o-2024-08-06",

  messages: \[

    { role: "system", content: systemPrompt },

    { role: "user", content: userPrompt }

  \],

  response\_format: {

    type: "json\_schema",

    json\_schema: {

      name: "lead\_classification",

      schema: responseSchema,

      strict: true

    }

  }

});

---

## 8\. PANTALLAS (Frontend)

### 1\. **Login / Register**

- Email \+ password  
- Validación básica  
- Link a "olvidé mi contraseña" (v2)

### 2\. **Dashboard Principal**

- KPIs en cards:  
  - Total de leads  
  - Hot leads (rojo)  
  - Warm leads (naranja)  
  - Cold leads (gris)  
  - Costo total de APIs (USD)  
- Gráfico simple: distribución de temperaturas (pie chart)  
- Botón grande: "Cargar leads"  
- Botón: "Ver todos los leads"

### 3\. **Módulo: Cargar Leads**

- Input: CSV upload o form manual  
- Campos: nombre, email, empresa, chat\_history (texto)  
- Preview antes de guardar  
- Botón: "Clasificar todos"  
- Spinner mientras procesa

### 4\. **Módulo: Listado de Leads**

- Tabla:  
  - Nombre | Empresa | Email | Temperatura | Confianza | Acciones  
- Filtros:  
  - Por temperatura (cold/warm/hot)  
  - Por empresa (busca)  
- Acciones por lead:  
  - Ver detalles  
  - Reclasificar  
  - Agregar nota  
  - Enviar mensaje

### 5\. **Módulo: Detalles del Lead**

- Card con info básica  
- Historial de clasificaciones (quién, cuándo, modelo usado)  
- Botón: "Enviar mensaje"  
- Área: Notas del usuario (feedback)  
- Chat history original (readonly)

### 6\. **Módulo: Templates de Mensaje**

- Tabla: Temperature | Canal | Preview | Acciones  
- Botón: "Crear nuevo template"  
- Modal para crear/editar:  
  - Seleccionar temperatura  
  - Seleccionar canal (email/whatsapp/both)  
  - Escribir template (con autocomplete de variables: {{lead\_name}}, {{company}}, etc.)  
  - Botón: Guardar

### 7\. **Módulo: Enviar Mensaje**

- Seleccionar lead  
- Mostrar template recomendado (según temperatura)  
- Preview del mensaje con variables inyectadas  
- Botón: "Enviar por email" / "Enviar por WhatsApp" / "Ambos"  
- Confirmación post-envío

### 8\. **Módulo: Historial de Mensajes Enviados**

- Tabla:  
  - Lead | Temperatura | Canal | Fecha | Status | Acciones  
- Filtros: por status (sent/failed/clicked)  
- Acción: Reenviar si falló

### 9\. **Analytics / Costos**

- Tabla de API logs:  
  - Proveedor | Tokens (input/output) | Costo USD | Fecha  
- Resumen:  
  - Total gastado este mes  
  - Promedio por clasificación  
  - Breakdown: OpenAI vs Anthropic vs Ollama (dinero)  
- Gráfico: Costo por día (últimos 7 días)

### 10\. **Configuración (v2)**

- API Keys (para que el usuario ponga sus propias claves)  
- SMTP config (para email)  
- Preferencias (default: Ollama vs API paga)

---

## 9\. FEATURES: MVP vs STRETCH

### MVP (Semanas 1-5, obligatorio)

1. ✅ Auth (login/register)  
2. ✅ Cargar leads (CSV o manual)  
3. ✅ Clasificar leads con IA (con costo optimizado)  
4. ✅ Templates de mensaje por temperatura  
5. ✅ Enviar email SMTP real  
6. ✅ Generar links WhatsApp (wa.me)  
7. ✅ Historial de mensajes  
8. ✅ Dashboard con KPIs  
9. ✅ API logs (tracking de costos)  
10. ✅ Deploy en producción (Railway/Render)

### STRETCH (si hay tiempo, semana 6\)

- 🟡 Notas del usuario con feedback (para reentrenamiento)  
- 🟡 Reclasificación de un lead  
- 🟡 Batch processing con Ollama  
- 🟡 Templates con A/B testing (enviar 2 variantes, ver cuál tiene más clicks)  
- 🟡 Integración con Google Sheets (leer leads directamente)  
- 🟡 Webhooks para recibir leads desde un formulario externo

---

## 10\. PLAN SEMANAL

### Semana 1: Setup \+ Autenticación

**Entregable:** Proyecto corriendo local, usuarios pueden registrarse y loguear.

- Setup: React \+ Node \+ PostgreSQL  
- Modelo DB básico (users)  
- JWT auth en backend  
- Login/register forms en frontend

**Pre-requisito:** Cursor IDE instalado, PostgreSQL corriendo.

---

### Semana 2: Leads \+ Carga de Datos

**Entregable:** Usuarios pueden cargar leads (manual o CSV) y verlos en una tabla.

- CRUD de leads (backend)  
- CSV parser  
- Tabla de leads en frontend  
- Validación de datos

**Pre-requisito:** Entender la estructura de PostgreSQL, saber qué es un parser.

---

### Semana 3: IA \- Clasificación con APIs Pagas

**Entregable:** Sistema de clasificación funcional con OpenAI/Anthropic \+ tracking de costos.

- Integración OpenAI API (GPT-4o Mini)  
- Integración Anthropic API (Claude)  
- Response schema con JSON stricto  
- Optimización de prompts (tema central)  
- Guardar classifications en DB  
- API logs

**Pre-requisito:** Tener API keys de OpenAI y Anthropic. Entender qué son tokens.

---

### Semana 4: IA \- Clasificación Local \+ Email

**Entregable:** Ollama corriendo local \+ envío de emails SMTP real.

- Instalación Ollama  
- Integración Ollama en backend (misma interface que OpenAI)  
- Lógica de decisión: ¿Cuándo usar Ollama vs API paga?  
- Integración Resend.com (o similar SMTP gratuito)  
- Templates de mensaje por temperatura  
- Envío de emails real

**Pre-requisito:** Entender la diferencia de costo/velocidad entre APIs pagas y locales.

---

### Semana 5: Entrega de Mensajes \+ Dashboard

**Entregable:** Sistema completo de envío (email \+ WhatsApp) \+ Dashboard con KPIs.

- Links WhatsApp (wa.me)  
- Status de mensajes (sent/failed/clicked)  
- Dashboard principal con KPIs  
- Historial de mensajes enviados  
- Gráficos simples

**Pre-requisito:** Conocer qué es wa.me, saber construir gráficos con Recharts.

---

### Semana 6: Deploy \+ Cierre

**Entregable:** App 100% en producción con URL pública. Proyecto en portafolio.

- Deploy en Railway/Render  
- Configuración de variables de entorno  
- Testing en producción  
- Troubleshooting en vivo  
- Code review final  
- Análisis de costos reales

**Pre-requisito:** Saber qué son variables de entorno, haber deployado antes.

---

## 11\. RESUMEN DE TECNOLOGÍAS CLAVE

| Tecnología | Por qué | Cuándo se enseña |
| :---- | :---- | :---- |
| **Cursor IDE** | Generación de código con IA integrada | Semana 1 |
| **Prompt Engineering** | Economizar tokens, mejorar respuestas | Semanas 3-4 |
| **Structured Outputs** | JSON schema para respuestas predecibles | Semana 3 |
| **Ollama** | IA local, sin costo, privacidad | Semana 4 |
| **OpenAI \+ Anthropic** | APIs pagas, más poderosas | Semana 3 |
| **PostgreSQL JSON** | Guardar datos no estructurados | Semana 2 |
| **SMTP real** | Email real, no mail-to-self | Semana 4 |
| **Railway/Render** | Deploy gratuito | Semana 6 |

---

## 12\. NOTAS PEDAGÓGICAS PARA LA DOCENCIA

### Principio: Decisión \= Aprendizaje

Los alumnos no solo van a construir una app. Van a tomar decisiones reales sobre costo vs. velocidad, privacidad vs. facilidad, etc.

**Ejemplo:** "¿Vos clasificarías 500 leads con GPT-4o o con Ollama local? ¿Por qué? Calcula el costo."

### Tema transversal: Prompt Engineering

Cada semana, una sesión corta sobre cómo optimizar prompts. No es una clase teórica. Es: "Bajamos el costo un 40%. ¿Cómo?" Luego muestras el prompt viejo vs. el nuevo.

### Tema transversal: Debugging en vivo

La mitad de las clases es live coding. Los alumnos van a ver errores, van a ver cómo los solucionas con IA, y van a aprender de eso.

### Feedback loop

- Semana 6: Recopila notas de los usuarios (feedback en la app)  
- Eso se guarda como "human\_notes" en la DB  
- Es el primer paso hacia un sistema que aprende de sus propios errores

