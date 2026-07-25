import anthropic from '../config/anthropic.js';

const MODEL = 'claude-haiku-4-5';

const SYSTEM_PROMPT = `Eres un experto en ventas. Clasificás leads por temperatura de venta.
- cold: sin interés, primera vez contactándose
- warm: mostró interés, posible cliente
- hot: está listo para comprar, urgencia alta`;

const CLASSIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    temperature: { type: 'string', enum: ['cold', 'warm', 'hot'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    reasoning: { type: 'string', maxLength: 200 },
  },
  required: ['temperature', 'confidence', 'reasoning'],
  additionalProperties: false,
};

function buildUserPrompt(lead) {
  const chatSummary = (lead.chat_history ?? [])
    .slice(-3)
    .join(' | ') || 'sin mensajes todavía';

  return `Lead: ${lead.name} | Empresa: ${lead.company} | últimos mensajes: ${chatSummary}
Clasificá su temperatura y explicá por qué.`;
}

export async function classifyLead(lead) {
  let response;
  try {
    response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 300,
      system: SYSTEM_PROMPT,
      output_config: {
        format: { type: 'json_schema', schema: CLASSIFICATION_SCHEMA },
      },
      messages: [{ role: 'user', content: buildUserPrompt(lead) }],
    });
  } catch (error) {
    console.error(
      '[anthropic] request failed:',
      error.status ?? error.name,
      JSON.stringify(error.error ?? error.message),
    );
    throw error;
  }

  console.log('[anthropic] response:', JSON.stringify(response));

  const textBlock = response.content.find((block) => block.type === 'text');
  const result = JSON.parse(textBlock.text);

  return {
    temperature: result.temperature,
    confidence: result.confidence,
    reasoning: result.reasoning,
    tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
    modelUsed: response.model,
  };
}
