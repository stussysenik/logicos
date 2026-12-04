import { describe, expect, test } from 'bun:test';
import { addEdge, compileGraph, executeGraph, exportCode, validateGraph } from '../src/compiler';
import type { Graph } from '../src/types';

const base = (): Graph => ({ nodes: [
  { id: 't', kind: 'trigger', label: 'Trigger', config: {}, ports: [{ id: 't.out.record', dir: 'out', name: 'record', type: 'NotionRecord' }, { id: 't.out.amount', dir: 'out', name: 'amount', type: 'number' }, { id: 't.out.ok', dir: 'out', name: 'ok', type: 'boolean' }] },
  { id: 'g', kind: 'logic', label: 'Margin guard', config: { floor: 20 }, ports: [{ id: 'g.in.price', dir: 'in', name: 'price', type: 'number' }, { id: 'g.out.ok', dir: 'out', name: 'ok', type: 'boolean' }] },
  { id: 'a', kind: 'action', label: 'Create Notion page', config: { database: 'Projects' }, ports: [{ id: 'a.in.record', dir: 'in', name: 'record', type: 'NotionRecord' }] },
], edges: [] });

describe('compiler', () => {
  test('connects compatible ports', () => {
    const r = addEdge(base(), 't.out.amount', 'g.in.price');
    expect(r.ok).toBe(true);
    expect(r.graph.edges.length).toBe(1);
  });

  test('blocks type mismatch', () => {
    const r = addEdge(base(), 't.out.ok', 'g.in.price');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('boolean is not assignable to number');
  });

  test('blocks input arity', () => {
    let g = base();
    g.nodes.push({ id: 'n2', kind: 'trigger', label: 'T2', config: {}, ports: [{ id: 'n2.out.n', dir: 'out', name: 'n', type: 'number' }] });
    g = addEdge(g, 't.out.amount', 'g.in.price').graph;
    const r = addEdge(g, 'n2.out.n', 'g.in.price');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('INPUT_ARITY');
  });

  test('validates unknown port', () => {
    const g = base();
    g.edges.push({ id: 'e1', from: 'nope', to: 'g.in.price' });
    const v = validateGraph(g);
    expect(v.ok).toBe(false);
  });

  test('compiles and executes', () => {
    let g = base();
    g = addEdge(g, 't.out.amount', 'g.in.price').graph;
    g = addEdge(g, 't.out.record', 'a.in.record').graph;
    const c = compileGraph(g);
    expect(c.validation.ok).toBe(true);
    const ex = executeGraph(g, { record: { id: 'l1', name: 'Acme', status: 'Qualified' }, amount: 42 });
    expect(ex.ok).toBe(true);
    expect(ex.outputs.g.outputs.ok).toBe(true);
  });

  test('skips false branch', () => {
    const g: Graph = { nodes: [
      { id: 't', kind: 'trigger', label: 'Trigger', config: {}, ports: [{ id: 't.out.amount', dir: 'out', name: 'amount', type: 'number' }, { id: 't.out.record', dir: 'out', name: 'record', type: 'NotionRecord' }] },
      { id: 'g', kind: 'logic', label: 'Margin guard', config: { floor: 20 }, ports: [{ id: 'g.in.price', dir: 'in', name: 'price', type: 'number' }, { id: 'g.out.ok', dir: 'out', name: 'ok', type: 'boolean' }] },
      { id: 'b', kind: 'logic', label: 'If / then', config: {}, ports: [{ id: 'b.in.cond', dir: 'in', name: 'condition', type: 'boolean' }, { id: 'b.in.record', dir: 'in', name: 'record', type: 'NotionRecord' }, { id: 'b.out.then', dir: 'out', name: 'then', type: 'NotionRecord' }] },
    ], edges: [ { id: 'e1', from: 't.out.amount', to: 'g.in.price' }, { id: 'e2', from: 'g.out.ok', to: 'b.in.cond' }, { id: 'e3', from: 't.out.record', to: 'b.in.record' } ] };
    const ex = executeGraph(g, { amount: 10, record: { id: 'l1' } });
    expect(ex.outputs.g.outputs.ok).toBe(false);
    expect(ex.outputs.b.status).toBe('skipped');
  });

  test('exports code', () => {
    const out = exportCode(base());
    expect(out.code).toContain('export const ir');
    expect(out.code).toContain('export async function run');
  });
});
