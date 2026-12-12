import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const llmProxy: Plugin = {
  name: 'opta-llm-proxy',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url !== '/__llm_proxy') return next();
      const fail = (status: number) => {
        res.statusCode = status;
        res.end();
      };
      if (req.method !== 'POST') return fail(405);
      const { origin, host } = req.headers;
      const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
      const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host ?? '');
      if (!local || !localHost || (origin && origin !== `http://${host}` && origin !== `https://${host}`)) {
        return fail(403);
      }
      if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') return fail(415);

      const controller = new AbortController();
      res.on('close', () => controller.abort());
      let target: URL;
      let headers: Headers;
      let body: string;
      try {
        let raw = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 2_000_000) return fail(413);
        }
        const payload = JSON.parse(raw);
        target = new URL(payload.targetUrl);
        if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
          return fail(400);
        }
        if (!payload.headers || typeof payload.headers !== 'object' || Array.isArray(payload.headers) ||
            !payload.body || typeof payload.body !== 'object' || Array.isArray(payload.body)) {
          return fail(400);
        }
        headers = new Headers(payload.headers);
        for (const key of ['host', 'connection', 'content-length', 'transfer-encoding', 'cookie']) {
          headers.delete(key);
        }
        body = JSON.stringify(payload.body);
      } catch {
        return fail(400);
      }
      try {
        const response = await fetch(target, {
          method: 'POST', headers, body, redirect: 'manual', signal: controller.signal,
        });
        res.statusCode = response.status;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(await response.text());
      } catch {
        fail(502);
      }
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), llmProxy],
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
