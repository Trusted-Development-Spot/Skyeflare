import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

const htmlPages = [
  'index.html',
  'hostinger-vs-bluehost.html',
  'coupons.html',
  'about.html',
  'contact.html',
  'privacy-policy.html',
  'terms.html',
];

const cleanRoutes = new Set(
  htmlPages
    .filter((page) => page !== 'index.html')
    .map((page) => `/${page.replace(/\.html$/, '')}`),
);

function cleanUrlMiddleware(): Plugin {
  const rewrite = (
    req: {url?: string},
    _res: unknown,
    next: () => void,
  ) => {
    if (req.url) {
      const [pathname, query] = req.url.split('?');
      const normalized =
        pathname.length > 1 && pathname.endsWith('/')
          ? pathname.slice(0, -1)
          : pathname;
      if (cleanRoutes.has(normalized)) {
        req.url = `${normalized}.html${query ? `?${query}` : ''}`;
      }
    }
    next();
  };

  return {
    name: 'clean-url-rewrites',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig(() => {
  return {
    appType: 'mpa' as const,
    plugins: [
      cleanUrlMiddleware(),
      tailwindcss(),
      {
        name: 'copy-static-site-assets',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }

          const srcData = path.resolve(__dirname, 'data');
          const distData = path.resolve(distDir, 'data');
          if (fs.existsSync(srcData)) {
            fs.cpSync(srcData, distData, {recursive: true, force: true});
          }

          for (const staticFile of ['CNAME', 'robots.txt', 'sitemap.xml', 'ads.txt']) {
            const srcPath = path.resolve(__dirname, staticFile);
            if (fs.existsSync(srcPath)) {
              fs.copyFileSync(srcPath, path.resolve(distDir, staticFile));
            }
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: Object.fromEntries(
          htmlPages.map((page) => [
            page.replace('.html', ''),
            path.resolve(__dirname, page),
          ]),
        ),
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
