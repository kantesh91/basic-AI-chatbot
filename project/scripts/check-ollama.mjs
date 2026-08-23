const url = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const model = process.env.OLLAMA_MODEL || 'llama3.2';
try {
  const response = await fetch(`${url}/api/tags`);
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  const data = await response.json();
  const models = (data.models || []).map((m) => m.name);
  const installed = models.some((name) => name === model || name.startsWith(`${model}:`));
  console.log(`Ollama is running at ${url}`);
  console.log(`Model ${model}: ${installed ? 'installed' : 'NOT installed'}`);
  if (!installed) console.log('Run: npm run setup:ai');
} catch (error) {
  console.error(`Cannot reach Ollama at ${url}. Is Ollama installed and running?`);
  console.error(error.message);
  process.exit(1);
}
