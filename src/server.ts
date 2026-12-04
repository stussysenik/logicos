import { Hono } from 'hono';
import { serveStatic } from 'hono/bun';
import { cors } from 'hono/cors';
import { addEdge, compileGraph, executeGraph, exportCode, removeEdge, updateNodeConfig, validateGraph } from './compiler';
import type { Flow } from './types';
import seed from './flows.seed.json';

const PORT = Number(process.env.PORT || 8000);
const DATA_PATH = new URL('../data/flows.json', import.meta.url);
let db: { flows: Flow[] } = { flows: structuredClone((seed as { flows: Flow[] }).flows) };

async function loadDb() {
  try { db = JSON.parse(await Bun.file(DATA_PATH).text()) as { flows: Flow[] }; } catch { await saveDb(); }
}
async function saveDb() {
  await Bun.write(DATA_PATH, JSON.stringify(db, null, 2));
}
function now() { return new Date().toISOString(); }
function flowById(id: string) { return db.flows.find((f) => f.id === id); }

await loadDb();

const app = new Hono();
app.use('/api/*', cors());

app.get('/api/health', (c) => c.json({ ok: true, service: 'logicos', mode: 'dummy', ts: now() }));
app.get('/api/connectors', (c) => c.json({
  ok: true,
  mode: 'dummy',
  connectors: [
    { id: 'notion', label: 'Notion', status: 'dummy', auth: 'none', actions: ['create_page', 'update_page'] },
    { id: 'slack', label: 'Slack', status: 'dummy', auth: 'none', actions: ['send_message'] },
    { id: 'webhook', label: 'Webhook', status: 'dummy', auth: 'none', actions: ['post'] },
  ],
}));

app.get('/api/flows', (c) => c.json(db));
app.post('/api/flows', async (c) => {
  const body = await c.req.json().catch(() => ({} as Partial<Flow>));
  const flow: Flow = { id: body.id || `flow_${Date.now()}`, name: body.name || 'Untitled flow', prompt: body.prompt || '', graph: body.graph || { nodes: [], edges: [] }, updatedAt: now() };
  db.flows.push(flow); await saveDb();
  return c.json({ ok: true, flow }, 201);
});
app.get('/api/flows/:id', (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  return c.json({ ok: true, flow });
});
app.put('/api/flows/:id', async (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  const body = await c.req.json().catch(() => ({} as Partial<Flow>));
  Object.assign(flow, body, { id: flow.id, updatedAt: now() }); await saveDb();
  return c.json({ ok: true, flow });
});
app.post('/api/flows/:id/edge', async (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  const body = await c.req.json().catch(() => ({ from: '', to: '' }));
  const r = addEdge(flow.graph, body.from, body.to);
  if (!r.ok) return c.json({ ok: false, error: r.error, flow }, 400);
  flow.graph = r.graph; flow.updatedAt = now(); await saveDb();
  return c.json({ ok: true, flow, edge: r.edge });
});
app.delete('/api/flows/:id/edge/:edgeId', async (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  const r = removeEdge(flow.graph, c.req.param('edgeId'));
  flow.graph = r.graph; flow.updatedAt = now(); await saveDb();
  return c.json({ ok: r.ok, flow });
});
app.post('/api/flows/:id/node-config', async (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  const body = await c.req.json().catch(() => ({ nodeId: '', patch: {} }));
  const r = updateNodeConfig(flow.graph, body.nodeId, body.patch || {});
  if (!r.ok) return c.json({ ok: false, error: r.error }, 400);
  flow.graph = r.graph; flow.updatedAt = now(); await saveDb();
  return c.json({ ok: true, flow });
});
app.post('/api/flows/:id/validate', (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  return c.json(validateGraph(flow.graph));
});
app.post('/api/flows/:id/compile', (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  return c.json(compileGraph(flow.graph));
});
app.post('/api/flows/:id/run', async (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  const body = await c.req.json().catch(() => ({ input: {} }));
  return c.json(executeGraph(flow.graph, body.input || {}));
});
app.get('/api/flows/:id/export', (c) => {
  const flow = flowById(c.req.param('id'));
  if (!flow) return c.json({ ok: false, error: 'flow not found' }, 404);
  const out = exportCode(flow.graph);
  return new Response(out.code, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'content-disposition': `attachment; filename="${flow.id}.mjs"` } });
});

app.get('/', (c) => c.redirect('/landing.html'));
app.use('/*', serveStatic({ root: './public' }));

export default { port: PORT, fetch: app.fetch };

if (import.meta.main) {
  console.log(`LogicOS running on http://localhost:${PORT}`);
  console.log(`Landing:  http://localhost:${PORT}/landing.html`);
  console.log(`App:      http://localhost:${PORT}/app.html`);
  console.log(`Probe:    http://localhost:${PORT}/probe.html`);
}
