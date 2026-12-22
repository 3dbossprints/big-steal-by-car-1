export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && (request.method === 'GET' || request.method === 'HEAD') && !url.pathname.startsWith('/assets/')) {
      const index = new URL('/', url);
      return env.ASSETS.fetch(new Request(index.toString(), { method: request.method }));
    }
    return res;
  },
};
