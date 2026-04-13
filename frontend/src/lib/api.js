const API = '/api';

export async function validateApiKey(provider, apiKey, model) {
  const res = await fetch(`${API}/settings/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, api_key: apiKey, model }),
  });
  return res.json();
}

export async function fetchModels(provider) {
  const res = await fetch(`${API}/models/${provider}`);
  return res.json();
}

export async function startTestRun(payload) {
  const res = await fetch(`${API}/test-run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function getTestRun(runId) {
  const res = await fetch(`${API}/test-run/${runId}`);
  return res.json();
}

export async function generateSteps(url, provider, apiKey, model) {
  const res = await fetch(`${API}/generate-steps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, provider, api_key: apiKey, model }),
  });
  return res.json();
}

export function connectWebSocket(runId, onMessage) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/ws/test-run/${runId}`);
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
  ws.onerror = (e) => console.error('WS error', e);
  return ws;
}
