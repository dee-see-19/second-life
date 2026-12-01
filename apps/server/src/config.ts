export interface ServerConfig {
  host: string;
  port: number;
}

function parsePort(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`PORT non valida: "${raw}"`);
  }
  return port;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    // 0.0.0.0 = raggiungibile anche dallo smartphone sulla stessa Wi-Fi.
    host: env.HOST ?? '0.0.0.0',
    port: parsePort(env.PORT, 3001),
  };
}
