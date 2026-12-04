export function makeId(prefix='id') {
  return `${prefix}_${Math.random().toString(36).slice(2,10)}`;
}
export function clone(x){ return JSON.parse(JSON.stringify(x)); }
export function portIndex(graph){
  const idx = {};
  for (const node of graph.nodes||[]) for (const port of node.ports||[]) idx[port.id] = {node, port};
  return idx;
}
export function isAssignable(fromType, toType){
  if (!fromType || !toType) return false;
  if (fromType === toType) return true;
  if (toType === 'json') return true;
  return false;
}
export function canConnect(graph, fromId, toId){
  const idx = portIndex(graph);
  const from = idx[fromId]; const to = idx[toId];
  if (!from || !to) return {ok:false, reason:'unknown port', code:'UNKNOWN_PORT'};
  if (from.port.dir !== 'out' || to.port.dir !== 'in') return {ok:false, reason:'connect output -> input', code:'PORT_DIR'};
  if (from.node.id === to.node.id) return {ok:false, reason:'cannot connect node to itself', code:'SELF'};
  if (!isAssignable(from.port.type, to.port.type)) return {ok:false, reason:`${from.port.type} is not assignable to ${to.port.type}`, code:'TYPE_MISMATCH', fromType:from.port.type, toType:to.port.type};
  const edges = graph.edges||[];
  if (edges.some(e=>e.to===toId && e.from===fromId)) return {ok:false, reason:'edge already exists', code:'DUPLICATE'};
  if (edges.some(e=>e.to===toId)) return {ok:false, reason:'input already connected', code:'INPUT_ARITY'};
  return {ok:true};
}
export function addEdge(graph, fromId, toId){
  const g = clone(graph);
  const r = canConnect(g, fromId, toId);
  if (!r.ok) return {graph, ok:false, error:r};
  g.edges.push({id: makeId('e'), from: fromId, to: toId});
  return {graph:g, ok:true, edge:g.edges[g.edges.length-1]};
}
export function removeEdge(graph, edgeId){
  const g = clone(graph); const before = g.edges.length;
  g.edges = (g.edges||[]).filter(e=>e.id!==edgeId);
  return {graph:g, ok:g.edges.length!==before};
}
export function updateNodeConfig(graph, nodeId, patch){
  const g = clone(graph); const node = (g.nodes||[]).find(n=>n.id===nodeId);
  if (!node) return {graph, ok:false, error:{reason:'unknown node', code:'UNKNOWN_NODE'}};
  node.config = {...(node.config||{}), ...patch}; return {graph:g, ok:true, node};
}
export function validateGraph(graph){
  const errors = []; const warnings = []; const idx = portIndex(graph);
  const seen = new Set();
  for (const edge of graph.edges||[]) {
    if (seen.has(edge.id)) errors.push({code:'DUP_EDGE_ID', message:`duplicate edge id ${edge.id}`, edgeId:edge.id});
    seen.add(edge.id);
    const from = idx[edge.from], to = idx[edge.to];
    if (!from || !to) { errors.push({code:'UNKNOWN_PORT', message:'edge references unknown port', edgeId:edge.id}); continue; }
    if (from.port.dir!=='out' || to.port.dir!=='in') errors.push({code:'PORT_DIR', message:'edge must go output->input', edgeId:edge.id});
    if (from.node.id===to.node.id) errors.push({code:'SELF', message:'self edge', edgeId:edge.id});
    if (!isAssignable(from.port.type,to.port.type)) errors.push({code:'TYPE_MISMATCH', message:`${from.port.type} is not assignable to ${to.port.type}`, edgeId:edge.id, from:edge.from,to:edge.to});
  }
  for (const node of graph.nodes||[]) for (const port of node.ports||[]) {
    if (port.dir==='in' && port.required!==false) {
      const wired = (graph.edges||[]).some(e=>e.to===port.id);
      if (!wired) warnings.push({code:'UNWIRED_INPUT', message:`${node.label}.${port.name} (${port.type}) is not connected`, nodeId:node.id, portId:port.id});
    }
  }
  return {ok: errors.length===0, errors, warnings};
}
export function topologicalOrder(graph){
  const nodes = graph.nodes||[]; const edges = graph.edges||[]; const byId = Object.fromEntries(nodes.map(n=>[n.id,n]));
  const indeg = Object.fromEntries(nodes.map(n=>[n.id,0])); const adj = Object.fromEntries(nodes.map(n=>[n.id,[]]));
  for (const e of edges){ const from=e.from.split('.')[0], to=e.to.split('.')[0]; if(byId[from]&&byId[to]&&from!==to){adj[from].push(to); indeg[to]++; } }
  const q=nodes.filter(n=>indeg[n.id]===0).map(n=>n.id); const out=[];
  while(q.length){ const id=q.shift(); out.push(id); for(const d of adj[id]){indeg[d]--; if(indeg[d]===0) q.push(d);} }
  for(const n of nodes) if(!out.includes(n.id)) out.push(n.id);
  return out.map(id=>byId[id]).filter(Boolean);
}
export function hash(str){ let h=2166136261; for(let i=0;i<str.length;i++){h^=str.charCodeAt(i); h=Math.imul(h,16777619);} return 'fnv1a_'+(h>>>0).toString(16); }
export function compileGraph(graph){
  const validation = validateGraph(graph);
  const ir = {irVersion:1, kind:'logicos.graph', nodes:(graph.nodes||[]).map(n=>({id:n.id,kind:n.kind,label:n.label,config:n.config||{},ports:(n.ports||[]).map(p=>({id:p.id,dir:p.dir,name:p.name,type:p.type,required:p.required!==false}))})), edges:(graph.edges||[]).map(e=>({id:e.id,from:e.from,to:e.to}))};
  const order = topologicalOrder(graph).map(n=>n.id);
  return {ir, validation, order, hash: hash(JSON.stringify(ir))};
}
export function executeGraph(graph, input={}){
  const compiled = compileGraph(graph);
  const trace = [];
  if (!compiled.validation.ok) return {ok:false, compiled, trace, error:'type validation failed', outputs:{}};
  const values = {...input};
  const outputs = {};
  for (const node of topologicalOrder(graph)) {
    const ins = {};
    for (const p of (node.ports||[]).filter(p=>p.dir==='in')) {
      const edge = (graph.edges||[]).find(e=>e.to===p.id);
      ins[p.name] = edge ? values[edge.from] : undefined;
    }
    let out = {status:'ok', outputs:{}, note:''};
    try { out = runNode(node, ins, {input}); } catch (e) { out = {status:'error', outputs:{}, note:String(e.message||e)}; }
    for (const p of (node.ports||[]).filter(p=>p.dir==='out')) if (out.outputs && p.name in out.outputs) values[p.id] = out.outputs[p.name];
    outputs[node.id] = {status:out.status||'ok', inputs:ins, outputs:out.outputs||{}, note:out.note||''};
    trace.push({nodeId:node.id,label:node.label,kind:node.kind,status:out.status||'ok',inputs:ins,outputs:out.outputs||{},note:out.note||''});
  }
  return {ok: trace.every(t=>t.status==='ok'||t.status==='skipped'), compiled, trace, outputs};
}
function runNode(node, ins, ctx){
  const c = node.config||{};
  if (node.kind==='trigger') {
    const record = ctx.input.record || {id:'lead_1', name:'Acme Studio', status:'Qualified'};
    return {outputs:{record, amount: ctx.input.amount ?? 42, isPaid: ctx.input.isPaid ?? true, text: ctx.input.text ?? record.name}, note:'trigger fired'};
  }
  if (node.kind==='logic' && (c.op || node.label.toLowerCase().includes('margin'))) {
    const price = Number(ins.price ?? 0); const floor = Number(ins.floor ?? c.floor ?? 20); const ok = price >= floor;
    return {outputs:{ok, result:ok}, note:`${price} >= ${floor} = ${ok}`};
  }
  if (node.kind==='logic' && (node.label.toLowerCase().includes('if') || (node.ports||[]).some(p=>p.name==='condition'))) {
    const cond = !!ins.condition; if (!cond) return {status:'skipped', outputs:{}, note:'condition false; branch not taken'};
    return {outputs:{then: ins.record, result: ins.record}, note:'condition true; branch taken'};
  }
  if (node.kind==='action' && node.label.toLowerCase().includes('slack')) return {outputs:{sent:true}, note:`would send Slack to ${c.channel||ins.channel||'#sales'}: ${JSON.stringify(ins.message ?? ins.record ?? '')}`};
  if (node.kind==='action' && node.label.toLowerCase().includes('notion')) return {outputs:{page:{id:'page_demo', database:c.database||'Projects', name:ins.record?.name||'Untitled'}}, note:`would create Notion page in ${c.database||'Projects'}`};
  if (node.kind==='action' && (node.label.toLowerCase().includes('http') || node.label.toLowerCase().includes('webhook'))) return {outputs:{response:{status:200,url:c.url||'https://example.com'}}, note:`would POST ${c.url||'https://example.com'}`};
  return {outputs:{result: ins.value ?? ins.record ?? null}, note:'passthrough'};
}
export function exportCode(graph){
  const {ir, validation} = compileGraph(graph);
  const body = [
    `// Generated from LogicOS IR ${ir.irVersion} (${hash(JSON.stringify(ir))})`,
    `export const ir = ${JSON.stringify(ir, null, 2)};`,
    `export async function run(input = {}) {`,
    `  const trace = [];`,
    `  // Execute with LogicOS runtime semantics (validated IR).`,
    `  return { ok: ${validation.ok ? 'true':'false'}, ir, trace, input };`,
    `}`
  ].join('\n');
  return {code: body, validation, ir};
}
