import http from 'node:http';

const PORT = Number(process.env.LOCAL_AI_PORT || 3001);
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';
const SYSTEM_PROMPT = 'You are a helpful, knowledgeable AI assistant. Provide clear, well-structured answers. Use markdown formatting when appropriate (headings, lists, code blocks, tables). Be concise but thorough.';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(res, status, body) {
  res.writeHead(status, { ...corsHeaders, 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 2_000_000) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

async function ollamaChat(messages, { stream = false, temperature = 0.7 } = {}) {
  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages,
      stream,
      options: { temperature },
    }),
  });
  return response;
}

async function handle(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders);
    return res.end();
  }

  if (req.method === 'GET' && req.url === '/health') {
    try {
      const response = await fetch(`${OLLAMA_URL}/api/tags`);
      const data = await response.json();
      const models = (data.models || []).map((m) => m.name);
      const installed = models.some((name) => name === OLLAMA_MODEL || name.startsWith(`${OLLAMA_MODEL}:`));
      return json(res, 200, { ok: response.ok, ollama: response.ok, model: OLLAMA_MODEL, installed, models });
    } catch (error) {
      return json(res, 503, { ok: false, ollama: false, model: OLLAMA_MODEL, error: error.message });
    }
  }

  if (req.method !== 'POST' || req.url !== '/api/chat') {
    return json(res, 404, { error: 'Not found' });
  }

  try {
    const body = await readBody(req);
    const inputMessages = body.messages;
    if (!Array.isArray(inputMessages) || inputMessages.length === 0) {
      return json(res, 400, { error: 'Messages array is required' });
    }

    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...inputMessages.map((m) => ({ role: m.role, content: String(m.content ?? '') })),
    ];

    if (body.generateTitle) {
      const titleResponse = await ollamaChat([
        { role: 'system', content: 'Generate a concise title of at most 6 words for the conversation. Return only the title, with no quotes and no ending punctuation.' },
        { role: 'user', content: String(inputMessages[0]?.content ?? '') },
      ], { stream: false, temperature: 0.4 });

      if (!titleResponse.ok) {
        const text = await titleResponse.text();
        return json(res, 502, { error: `Ollama title error: ${text}` });
      }
      const data = await titleResponse.json();
      const title = data.message?.content?.trim() || 'New chat';
      return json(res, 200, { title });
    }

    const ollamaResponse = await ollamaChat(messages, { stream: true, temperature: 0.7 });
    if (!ollamaResponse.ok) {
      const text = await ollamaResponse.text();
      return json(res, 502, { error: `Ollama error: ${text}` });
    }
    if (!ollamaResponse.body) {
      return json(res, 502, { error: 'Ollama returned no response body' });
    }

    res.writeHead(200, {
      ...corsHeaders,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Local-AI-Model': OLLAMA_MODEL,
    });

    const reader = ollamaResponse.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const chunk = JSON.parse(line);
            const content = chunk.message?.content;
            if (content) res.write(content);
          } catch {
            // Ignore malformed/incomplete NDJSON lines.
          }
        }
      }
      if (buffer.trim()) {
        try {
          const chunk = JSON.parse(buffer);
          if (chunk.message?.content) res.write(chunk.message.content);
        } catch {}
      }
    } finally {
      res.end();
    }
  } catch (error) {
    if (!res.headersSent) return json(res, 500, { error: error.message || 'Internal server error' });
    res.end();
  }
}

const server = http.createServer((req, res) => handle(req, res));
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Local AI server: http://127.0.0.1:${PORT}`);
  console.log(`Ollama: ${OLLAMA_URL}`);
  console.log(`Model: ${OLLAMA_MODEL}`);
  console.log('If the model is missing, run: npm run setup:ai');
});
