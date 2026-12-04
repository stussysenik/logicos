export type PortDir = 'in' | 'out';

export type Port = {
  id: string;
  dir: PortDir;
  name: string;
  type: string;
  required?: boolean;
};

export type NodeKind = 'trigger' | 'logic' | 'action';

export type GraphNode = {
  id: string;
  kind: NodeKind;
  label: string;
  x?: number;
  y?: number;
  config?: Record<string, unknown>;
  ports: Port[];
};

export type Edge = { id: string; from: string; to: string };

export type Graph = { nodes: GraphNode[]; edges: Edge[] };

export type Flow = {
  id: string;
  name: string;
  prompt: string;
  graph: Graph;
  updatedAt?: string;
};

export type ValidationIssue = {
  code: string;
  message: string;
  edgeId?: string;
  nodeId?: string;
  portId?: string;
  from?: string;
  to?: string;
};

export type ValidationResult = { ok: boolean; errors: ValidationIssue[]; warnings: ValidationIssue[] };
