// Vercel Serverless Function (Node.js runtime) — Hybrid AI Chess Coach
// Grounded in deterministic client-side engine facts + Vercel AI Gateway.

const AI_GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const DEFAULT_MODEL = 'google/gemini-2.5-flash';
const MAX_QUESTION_LEN = 500;
const MAX_HISTORY_TURNS = 6;

const SYSTEM_PROMPT = `You are Chess Studio's interactive chess coach.
You receive:
1. The player's exact question.
2. Recent conversation turns (if any) for follow-up context.
3. Ground-truth board analysis computed by our chess engine (FEN, opening, evaluation, top candidate moves with short lines, threats, hanging pieces, pins, king safety, pawn structure, last move, optional hypothetical move check, and the complete list of legal SAN moves).

Rules you MUST follow:
- Answer the player's SPECIFIC question directly first. Never dump a generic board overview unless they asked for one.
- Ground every chess claim in the provided engine data. Never invent pieces on squares, never contradict the engine evaluation or mentionedMoveCheck, and NEVER suggest a move that is not in boardContext.legalMoves (if legalMoves is empty, suggest no moves).
- Keep explanations crisp, warm, and instructive for a human player (explain WHY in plain chess terms: center control, king safety, hanging pieces, tactics, pawn structure, piece activity).
- For follow-up questions ("Why?", "What if they take?", "Tell me more"), directly expand on the previous assistant turn using the current board facts.
- For conceptual chess questions ("What is a pin?", "How does en passant work?"), explain the concept clearly and connect it to the live board if relevant.
- Respond ONLY with a valid JSON object matching this exact schema (no markdown fences, no extra prose):
{
  "tag": "1-3 word label (e.g. Tactics, Move Check, Strategy, Concept, Follow-Up)",
  "tone": "emerald | cyan | indigo | amber | crimson | neutral",
  "headline": "Direct 1-sentence answer to the player's exact question",
  "bullets": ["2 to 4 concise, concrete coaching points answering the question"],
  "suggestedMoves": [
    { "san": "exact SAN from legalMoves", "label": "short label e.g. Best move", "arrowType": "best | alt | hint | threat", "reason": "short concrete reason" }
  ],
  "highlightSquares": [
    { "square": "e4", "kind": "focus | danger | good" }
  ],
  "followUpSuggestions": ["2 to 3 short, natural follow-up questions"]
}`;

function getGatewayToken(request) {
  const apiKey = (process.env.AI_GATEWAY_API_KEY || '').trim();
  if (apiKey) return apiKey;

  const headerOidc = request && request.headers && typeof request.headers.get === 'function'
    ? (request.headers.get('x-vercel-oidc-token') || '').trim()
    : '';
  if (headerOidc) return headerOidc;

  return (process.env.VERCEL_OIDC_TOKEN || '').trim();
}

function getGatewayModel() {
  const configured = (process.env.AI_GATEWAY_MODEL || '').trim();
  return configured || DEFAULT_MODEL;
}

function extractJsonObject(rawText) {
  if (typeof rawText !== 'string') return null;
  let text = rawText.trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  const messages = [];
  for (const turn of history.slice(-MAX_HISTORY_TURNS)) {
    if (!turn || typeof turn !== 'object') continue;
    const q = typeof turn.question === 'string' ? turn.question.trim().slice(0, 300) : '';
    const aHeadline = typeof turn.headline === 'string' ? turn.headline.trim().slice(0, 300) : '';
    const aBullets = Array.isArray(turn.bullets)
      ? turn.bullets.filter(b => typeof b === 'string').slice(0, 3).map(b => b.trim().slice(0, 220))
      : [];
    if (q) {
      messages.push({ role: 'user', content: q });
    }
    if (aHeadline) {
      const summary = aBullets.length > 0 ? `${aHeadline}\n- ${aBullets.join('\n- ')}` : aHeadline;
      messages.push({ role: 'assistant', content: summary });
    }
  }
  return messages;
}

export async function GET(request) {
  const configured = Boolean(getGatewayToken(request));
  return Response.json(
    { ok: true, configured, model: getGatewayModel() },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request) {
  const token = getGatewayToken(request);
  if (!token) {
    return Response.json(
      { ok: false, fallback: true, reason: 'ai_not_configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, fallback: true, reason: 'invalid_json' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, MAX_QUESTION_LEN) : '';
  const boardContext = body?.boardContext && typeof body.boardContext === 'object' ? body.boardContext : null;

  if (!question || !boardContext || typeof boardContext.fen !== 'string') {
    return Response.json(
      { ok: false, fallback: true, reason: 'missing_fields' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const model = getGatewayModel();
  const historyMessages = sanitizeHistory(body.history);
  const userMessage = [
    `Live engine board context (ground truth):`,
    JSON.stringify(boardContext),
    ``,
    `Player's question: ${question}`
  ].join('\n');

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...historyMessages,
    { role: 'user', content: userMessage }
  ];

  try {
    const gatewayResp = await fetch(AI_GATEWAY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!gatewayResp.ok) {
      const errSnippet = (await gatewayResp.text().catch(() => '')).slice(0, 240);
      console.error('AI Coach gateway error', { status: gatewayResp.status, model, errSnippet });
      return Response.json(
        { ok: false, fallback: true, reason: `gateway_http_${gatewayResp.status}` },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const data = await gatewayResp.json();
    const content = data?.choices?.[0]?.message?.content;
    const parsed = extractJsonObject(content);

    if (!parsed || typeof parsed.headline !== 'string' || !parsed.headline.trim()) {
      console.error('AI Coach returned malformed JSON', { model });
      return Response.json(
        { ok: false, fallback: true, reason: 'malformed_model_output' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return Response.json(
      { ok: true, model: data?.model || model, answer: parsed },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('AI Coach request failed', {
      model,
      name: err?.name || 'Error',
      message: err?.message || String(err)
    });
    return Response.json(
      { ok: false, fallback: true, reason: err?.name === 'TimeoutError' ? 'timeout' : 'network_error' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
