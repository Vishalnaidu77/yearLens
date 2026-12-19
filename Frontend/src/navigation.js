export const STAGE_PATHS = {
  ingest: '/workspace',
  insights: '/insights',
  chat: '/chat',
  plan: '/plan',
  story: '/story',
};

export function stageFromPath(pathname) {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  return Object.keys(STAGE_PATHS).find((stage) => STAGE_PATHS[stage] === normalized) || 'ingest';
}
