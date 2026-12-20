// Usage: node tools/serve.mjs [port]
import { startServer } from './lib/serve.mjs';

const wanted = Number(process.argv[2] ?? process.env.PORT ?? 8080);
let server;
try {
  server = await startServer({ port: wanted });
} catch (err) {
  if (err.code !== 'EADDRINUSE') throw err;
  server = await startServer({ port: 0 });
  console.log(`Port ${wanted} is busy, using ${server.port} instead.`);
}
console.log(`Clashborne is running at ${server.url}\nPress Ctrl+C to stop.`);
