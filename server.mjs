import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addEdge, removeEdge, updateNodeConfig, validateGraph, compileGraph, executeGraph, exportCode } from './lib/compiler.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8000;
const DATA = path.join(__dirname, 'data', 'flows.json');

function loadDb(){
  return JSON.parse(fs.readFileSync(DATA, 'utf8'));
}
function saveDb(db){
  fs.writeFileSync(DATA, JSON.stringify(db, null, 2));
}
function json(res, status, body){
  const b = JSON.stringify(body);
  res.writeHead(status, {'content-type':'application/json; charset=utf-8','content-length':Buffer.byteLength(b),'access-control-allow-origin':'*'});
  res.end(b);
}
async function readBody(req){
  const chunks=[]; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {__raw:raw}; }
}
function sendFile(res, filePath){
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return false;
  const ext = path.extname(filePath).toLowerCase();
  const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.svg':'image/svg+xml'};
  const buf = fs.readFileSync(filePath);
  res.writeHead(200, {'content-type': types[ext]||'application/octet-stream', 'content-length': buf.length});
  res.end(buf); return true;
}
function findFlow(db, id){ return db.flows.find(f=>f.id===id); }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,DELETE,OPTIONS','access-control-allow-headers':'content-type'});
    return res.end();
  }
  try {
    if (p === '/api/health') return json(res,200,{ok:true,service:'logicos'});
    if (p === '/api/flows' && req.method === 'GET') return json(res,200,loadDb());
    if (p === '/api/flows' && req.method === 'POST') {
      const body = await readBody(req); const db = loadDb();
      const flow = {id: body.id || `flow_${Date.now()}`, name: body.name || 'Untitled flow', prompt: body.prompt||'', graph: body.graph || {nodes:[],edges:[]}};
      db.flows.push(flow); saveDb(db); return json(res,201,{ok:true,flow});
    }
    const m = p.match(/^\/api\/flows\/([^/]+)(?:\/(.*))?$/);
    if (m) {
      const id = decodeURIComponent(m[1]); const action = m[2] || '';
      const db = loadDb(); const flow = findFlow(db,id);
      if (!flow) return json(res,404,{ok:false,error:'flow not found'});
      if (req.method === 'GET' && !action) return json(res,200,{ok:true,flow});
      if (req.method === 'PUT' && !action) {
        const body = await readBody(req); Object.assign(flow, body, {id: flow.id}); saveDb(db); return json(res,200,{ok:true,flow});
      }
      if (req.method === 'POST' && action === 'edge') {
        const body = await readBody(req); const r = addEdge(flow.graph, body.from, body.to);
        if (r.ok) { flow.graph = r.graph; saveDb(db); return json(res,200,{ok:true,flow,edge:r.edge}); }
        return json(res,400,{ok:false,error:r.error,flow});
      }
      if (req.method === 'DELETE' && action.startsWith('edge/')) {
        const edgeId = decodeURIComponent(action.slice(5)); const r = removeEdge(flow.graph, edgeId);
        flow.graph = r.graph; saveDb(db); return json(res,200,{ok:r.ok,flow});
      }
      if (req.method === 'POST' && action === 'node-config') {
        const body = await readBody(req); const r = updateNodeConfig(flow.graph, body.nodeId, body.patch||{});
        if (r.ok) { flow.graph = r.graph; saveDb(db); return json(res,200,{ok:true,flow}); }
        return json(res,400,{ok:false,error:r.error});
      }
      if (req.method === 'POST' && action === 'validate') return json(res,200,{ok:true, ...validateGraph(flow.graph)});
      if (req.method === 'POST' && action === 'compile') return json(res,200,{ok:true, ...compileGraph(flow.graph)});
      if (req.method === 'POST' && action === 'run') {
        const body = await readBody(req); const result = executeGraph(flow.graph, body.input || {});
        return json(res,200,{ok:result.ok, ...result});
      }
      if (req.method === 'GET' && action === 'export') {
        const out = exportCode(flow.graph);
        res.writeHead(200, {'content-type':'text/javascript; charset=utf-8','content-disposition':`attachment; filename="${flow.id}.mjs"`});
        return res.end(out.code);
      }
      return json(res,404,{ok:false,error:'unknown flow action'});
    }

    // static
    const reqPath = p === '/' ? '/landing.html' : p;
    const filePath = path.join(__dirname, reqPath);
    if (!filePath.startsWith(__dirname)) return json(res,403,{ok:false,error:'forbidden'});
    if (sendFile(res, filePath)) return;
    return json(res,404,{ok:false,error:'not found'});
  } catch (e) {
    return json(res,500,{ok:false,error:String(e.message||e)});
  }
});

server.listen(PORT, () => console.log(`LogicOS running on http://localhost:${PORT}`));
