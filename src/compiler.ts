import type { Edge, Graph, GraphNode, ValidationResult } from './types';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

export function portIndex(graph: Graph) {
  const idx: Record<string, { node: GraphNode; port: GraphNode['ports'][number] }> = {};
  for (const node of graph.nodes || []) for (const port of node.ports || []) idx[port.id] = { node, port };
  return idx;
}

export function isAssignable(fromType: string | undefined, toType: string | undefined): boolean {
  if (!fromType || !toType) return false;
  if (fromType === toType) return true;
  if (toType === 'json') return true;
  return false;
}

export function canConnect(graph: Graph, fromId: string, toId: string) {
  const idx = portIndex(graph);
  const from = idx[fromId];
  const to = idx[toId];
  if (!from || !to) return { ok: false as const, reason: 'unknown port', code: 'UNKNOWN_PORT' };
  if (from.port.dir !== 'out' || to.port.dir !== 'in') return { ok: false as const, reason: 'connect output -> input', code: 'PORT_DIR' };
  if (from.node.id === to.node.id) return { ok: false as const, reason: 'cannot connect node to itself', code: 'SELF' };
  if (!isAssignable(from.port.type, to.port.type)) {
    return { ok: false as const, reason: `${from.port.type} is not assignable to ${to.port.type}`, code: 'TYPE_MISMATCH', fromType: from.port.type, toType: to.port.type };
  }
  const edges = graph.edges || [];
  if (edges.some((e) => e.to === toId && e.from === fromId)) return { ok: false as const, reason: 'edge already exists', code: 'DUPLICATE' };
  if (edges.some((e) => e.to === toId)) return { ok: false as const, reason: 'input already connected', code: 'INPUT_ARITY' };
  return { ok: true as const };
}

export function addEdge(graph: Graph, fromId: string, toId: string) {
  const g = clone(graph);
  const r = canConnect(g, fromId, toId);
  if (!r.ok) return { graph, ok: false as const, error: r };
  const edge: Edge = { id: makeId('e'), from: fromId, to: toId };
  g.edges.push(edge);
  return { graph: g, ok: true as const, edge };
}

export function removeEdge(graph: Graph, edgeId: string) {
  const g = clone(graph);
  const before = (g.edges || []).length;
  g.edges = (g.edges || []).filter((e) => e.id !== edgeId);
  return { graph: g, ok: g.edges.length !== before };
}

export function updateNodeConfig(graph: Graph, nodeId: string, patch: Record<string, unknown>) {
  const g = clone(graph);
  const node = (g.nodes || []).find((n) => n.id === nodeId);
  if (!node) return { graph, ok: false as const, error: { reason: 'unknown node', code: 'UNKNOWN_NODE' } };
  node.config = { ...(node.config || {}), ...patch };
  return { graph: g, ok: true as const, node };
}

export function validateGraph(graph: Graph): ValidationResult {
  const errors: ValidationResult['errors'] = [];
  const warnings: ValidationResult['warnings'] = [];
  const idx = portIndex(graph);
  const seen = new Set<string>();

  for (const edge of graph.edges || []) {
    if (seen.has(edge.id)) errors.push({ code: 'DUP_EDGE_ID', message: `duplicate edge id ${edge.id}`, edgeId: edge.id });
    seen.add(edge.id);
    const from = idx[edge.from];
    const to = idx[edge.to];
    if (!from || !to) { errors.push({ code: 'UNKNOWN_PORT', message: 'edge references unknown port', edgeId: edge.id }); continue; }
    if (from.port.dir !== 'out' || to.port.dir !== 'in') errors.push({ code: 'PORT_DIR', message: 'edge must go output->input', edgeId: edge.id });
    if (from.node.id === to.node.id) errors.push({ code: 'SELF', message: 'self edge', edgeId: edge.id });
    if (!isAssignable(from.port.type, to.port.type)) errors.push({ code: 'TYPE_MISMATCH', message: `${from.port.type} is not assignable to ${to.port.type}`, edgeId: edge.id, from: edge.from, to: edge.to });
  }

  for (const node of graph.nodes || []) for (const port of node.ports || []) {
    if (port.dir === 'in' && port.required !== false) {
      const wired = (graph.edges || []).some((e) => e.to === port.id);
      if (!wired) warnings.push({ code: 'UNWIRED_INPUT', message: `${node.label}.${port.name} (${port.type}) is not connected`, nodeId: node.id, portId: port.id });
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function topologicalOrder(graph: Graph): GraphNode[] {
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const indeg: Record<string, number> = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  const adj: Record<string, string[]> = Object.fromEntries(nodes.map((n) => [n.id, [] as string[]]));
  for (const e of edges) {
    const from = e.from.split('.')[0];
    const to = e.to.split('.')[0];
    if (byId[from] && byId[to] && from !== to) { adj[from].push(to); indeg[to]++; }
  }
  const q = nodes.filter((n) => indeg[n.id] === 0).map((n) => n.id);
  const out: string[] = [];
  while (q.length) { const id = q.shift()!; out.push(id); for (const d of adj[id]) { indeg[d]--; if (indeg[d] === 0) q.push(d); } }
  for (const n of nodes) if (!out.includes(n.id)) out.push(n.id);
  return out.map((id) => byId[id]).filter(Boolean);
}

export function hash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

export function compileGraph(graph: Graph) {
  const validation = validateGraph(graph);
  const ir = {
    irVersion: 1,
    kind: 'logicos.graph',
    nodes: (graph.nodes || []).map((n) => ({ id: n.id, kind: n.kind, label: n.label, config: n.config || {}, ports: (n.ports || []).map((p) => ({ id: p.id, dir: p.dir, name: p.name, type: p.type, required: p.required !== false })) })),
    edges: (graph.edges || []).map((e) => ({ id: e.id, from: e.from, to: e.to })),
  };
  const order = topologicalOrder(graph).map((n) => n.id);
  return { ir, validation, order, hash: hash(JSON.stringify(ir)) };
}

type RunResult = { status: 'ok' | 'skipped' | 'error'; outputs: Record<string, unknown>; note: string };

function runNode(node: GraphNode, ins: Record<string, unknown>, ctx: { input: Record<string, unknown> }): RunResult {
  const c = (node.config || {}) as Record<string, unknown>;
  if (node.kind === 'trigger') {
    const record = ctx.input.record || { id: 'lead_1', name: 'Acme Studio', status: 'Qualified' };
    return { status: 'ok', outputs: { record, amount: ctx.input.amount ?? 42, isPaid: ctx.input.isPaid ?? true, text: ctx.input.text ?? (record as { name?: string }).name }, note: 'trigger fired (dummy)' };
  }
  if (node.kind === 'logic' && (c.op || node.label.toLowerCase().includes('margin'))) {
    const price = Number(ins.price ?? 0);
    const floor = Number(ins.floor ?? c.floor ?? 20);
    const ok = price >= floor;
    return { status: 'ok', outputs: { ok, result: ok }, note: `${price} >= ${floor} = ${ok}` };
  }
  if (node.kind === 'logic' && (node.label.toLowerCase().includes('if') || (node.ports || []).some((p) => p.name === 'condition'))) {
    const cond = Boolean(ins.condition);
    if (!cond) return { status: 'skipped', outputs: {}, note: 'condition false; branch not taken' };
    return { status: 'ok', outputs: { then: ins.record, result: ins.record }, note: 'condition true; branch taken' };
  }
  if (node.kind === 'action' && node.label.toLowerCase().includes('slack')) return { status: 'ok', outputs: { sent: true }, note: `dummy: would send Slack to ${c.channel || ins.channel || '#sales'}` };
  if (node.kind === 'action' && node.label.toLowerCase().includes('notion')) return { status: 'ok', outputs: { page: { id: 'page_demo', database: c.database || 'Projects', name: (ins.record as { name?: string } | undefined)?.name || 'Untitled' } }, note: `dummy: would create Notion page in ${c.database || 'Projects'}` };
  if (node.kind === 'action' && (node.label.toLowerCase().includes('http') || node.label.toLowerCase().includes('webhook'))) return { status: 'ok', outputs: { response: { status: 200, url: c.url || 'https://example.com' } }, note: `dummy: would POST ${c.url || 'https://example.com'}` };
  return { status: 'ok', outputs: { result: ins.value ?? ins.record ?? null }, note: 'passthrough' };
}

export type NodeRun = { status: RunResult['status']; inputs: Record<string, unknown>; outputs: Record<string, unknown>; note: string };

export function executeGraph(graph: Graph, input: Record<string, unknown> = {}) {
  const compiled = compileGraph(graph);
  const trace: Array<Record<string, unknown>> = [];
  if (!compiled.validation.ok) return { ok: false as const, mode: 'dummy' as const, compiled, trace, error: 'type validation failed', outputs: {} as Record<string, NodeRun> };
  const values: Record<string, unknown> = { ...input };
  const outputs: Record<string, NodeRun> = {};
  for (const node of topologicalOrder(graph)) {
    const ins: Record<string, unknown> = {};
    for (const p of (node.ports || []).filter((x) => x.dir === 'in')) {
      const edge = (graph.edges || []).find((e) => e.to === p.id);
      ins[p.name] = edge ? values[edge.from] : undefined;
    }
    let out: RunResult;
    try { out = runNode(node, ins, { input }); } catch (e) { out = { status: 'error', outputs: {}, note: String((e as Error).message || e) }; }
    for (const p of (node.ports || []).filter((x) => x.dir === 'out')) if (out.outputs && p.name in out.outputs) values[p.id] = out.outputs[p.name];
    outputs[node.id] = { status: out.status, inputs: ins, outputs: out.outputs, note: out.note };
    trace.push({ nodeId: node.id, label: node.label, kind: node.kind, status: out.status, inputs: ins, outputs: out.outputs, note: out.note });
  }
  return { ok: trace.every((t) => t.status === 'ok' || t.status === 'skipped'), mode: 'dummy' as const, compiled, trace, outputs };
}

export function exportCode(graph: Graph) {
  const { ir, validation } = compileGraph(graph);
  const code = [
    `// Generated from LogicOS IR ${ir.irVersion} (${hash(JSON.stringify(ir))})`,
    `// Dummy export: no API keys/connectors required.`,
    `export const ir = ${JSON.stringify(ir, null, 2)};`,
    `export async function run(input = {}) {`,
    `  // Execute with the LogicOS runtime (server/lib/compiler).`,
    `  return { ok: ${validation.ok ? 'true' : 'false'}, mode: 'dummy', ir, input };`,
    `}`,
    '',
  ].join('\n');
  return { code, validation, ir };
}
