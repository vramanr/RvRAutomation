const API = '/api/code2test';

export async function createProject(name, files) {
  const formData = new FormData();
  formData.append('name', name);
  for (const file of files) {
    formData.append('files', file);
  }
  const res = await fetch(`${API}/projects`, { method: 'POST', body: formData });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
    throw new Error(err.detail || 'Upload failed');
  }
  return res.json();
}

export async function listProjects() {
  const res = await fetch(`${API}/projects`);
  return res.json();
}

export async function getProject(projectId) {
  const res = await fetch(`${API}/projects/${projectId}`);
  if (!res.ok) throw new Error('Project not found');
  return res.json();
}

export async function deleteProject(projectId) {
  const res = await fetch(`${API}/projects/${projectId}`, { method: 'DELETE' });
  return res.json();
}

export async function analyzeProject(projectId, llmSettings) {
  const res = await fetch(`${API}/projects/${projectId}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ llm_settings: llmSettings }),
  });
  return res.json();
}

export async function getRules(projectId) {
  const res = await fetch(`${API}/projects/${projectId}/rules`);
  return res.json();
}

export async function updateRule(projectId, ruleId, updates) {
  const res = await fetch(`${API}/projects/${projectId}/rules/${ruleId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return res.json();
}

export async function generateTestCases(projectId, llmSettings) {
  const res = await fetch(`${API}/projects/${projectId}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ llm_settings: llmSettings }),
  });
  return res.json();
}

export async function getTestCases(projectId) {
  const res = await fetch(`${API}/projects/${projectId}/testcases`);
  return res.json();
}

export async function exportTestCases(projectId, format = 'excel') {
  const res = await fetch(`${API}/projects/${projectId}/export?format=${format}`, {
    method: 'POST',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Export failed' }));
    throw new Error(err.detail || 'Export failed');
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : `test_cases.${format === 'excel' ? 'xlsx' : format}`;
  return { blob, filename };
}
