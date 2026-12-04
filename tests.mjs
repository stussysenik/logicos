import test from 'node:test';
import assert from 'node:assert/strict';
import {canConnect, addEdge, validateGraph, compileGraph, executeGraph, exportCode} from './lib/compiler.mjs';

const base = () => ({nodes:[
  {id:'t',kind:'trigger',label:'Trigger',config:{},ports:[{id:'t.out.record',dir:'out',name:'record',type:'NotionRecord'},{id:'t.out.amount',dir:'out',name:'amount',type:'number'},{id:'t.out.ok',dir:'out',name:'ok',type:'boolean'}]},
  {id:'g',kind:'logic',label:'Margin guard',config:{floor:20},ports:[{id:'g.in.price',dir:'in',name:'price',type:'number'},{id:'g.out.ok',dir:'out',name:'ok',type:'boolean'}]},
  {id:'a',kind:'action',label:'Create Notion page',config:{database:'Projects'},ports:[{id:'a.in.record',dir:'in',name:'record',type:'NotionRecord'}]},
], edges:[]});

test('compatible edge connects', () => {
  const r = addEdge(base(), 't.out.amount', 'g.in.price');
  assert.equal(r.ok, true);
  assert.equal(r.graph.edges.length, 1);
});
test('type mismatch blocked', () => {
  const r = addEdge(base(), 't.out.ok', 'g.in.price');
  assert.equal(r.ok, false);
  assert.match(r.error.reason, /boolean is not assignable to number/);
});
test('input arity blocked', () => {
  let g = base();
  g.nodes.push({id:'n2',kind:'trigger',label:'T2',config:{},ports:[{id:'n2.out.n',dir:'out',name:'n',type:'number'}]});
  g = addEdge(g, 't.out.amount', 'g.in.price').graph;
  const r = addEdge(g, 'n2.out.n', 'g.in.price');
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'INPUT_ARITY');
});
test('validate catches unknown port', () => {
  const g = base(); g.edges.push({id:'e1',from:'nope',to:'g.in.price'});
  const v = validateGraph(g);
  assert.equal(v.ok, false);
});
test('compile and execute ok graph', () => {
  let g = base();
  g = addEdge(g, 't.out.amount','g.in.price').graph;
  g = addEdge(g, 't.out.record','a.in.record').graph;
  g = addEdge(g, 'g.out.ok','g.out.ok').graph; // no-op bad self connect not possible; skip
  const c = compileGraph(g);
  assert.equal(c.validation.ok, true);
  const ex = executeGraph(g, {record:{id:'l1',name:'Acme',status:'Qualified'}, amount:42});
  assert.equal(ex.ok, true);
  assert.equal(ex.outputs.g.outputs.ok, true);
});
test('execute skips false branch', () => {
  const g = {nodes:[
    {id:'t',kind:'trigger',label:'Trigger',config:{},ports:[{id:'t.out.amount',dir:'out',name:'amount',type:'number'},{id:'t.out.record',dir:'out',name:'record',type:'NotionRecord'}]},
    {id:'g',kind:'logic',label:'Margin guard',config:{floor:20},ports:[{id:'g.in.price',dir:'in',name:'price',type:'number'},{id:'g.out.ok',dir:'out',name:'ok',type:'boolean'}]},
    {id:'b',kind:'logic',label:'If / then',config:{},ports:[{id:'b.in.cond',dir:'in',name:'condition',type:'boolean'},{id:'b.in.record',dir:'in',name:'record',type:'NotionRecord'},{id:'b.out.then',dir:'out',name:'then',type:'NotionRecord'}]},
  ], edges:[{id:'e1',from:'t.out.amount',to:'g.in.price'},{id:'e2',from:'g.out.ok',to:'b.in.cond'},{id:'e3',from:'t.out.record',to:'b.in.record'}]};
  const ex = executeGraph(g, {amount:10, record:{id:'l1'}});
  assert.equal(ex.outputs.g.outputs.ok, false);
  assert.equal(ex.outputs.b.status, 'skipped');
});
test('export code contains IR', () => {
  const out = exportCode(base());
  assert.match(out.code, /export const ir/);
  assert.match(out.code, /export async function run/);
});
