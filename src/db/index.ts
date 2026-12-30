import { Pool as NeonPool, neonConfig } from '@neondatabase/serverless';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { Pool as PgPool } from 'pg';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import ws from 'ws';
import * as schema from './schema';

const connectionString =
  process.env.DATABASE_URL?.trim() ||
  'postgresql://placeholder:placeholder@localhost:5432/tumioparbe';

const isLocalPostgres =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1') ||
  connectionString.includes('::1');

function createDb() {
  if (isLocalPostgres) {
    const pgPool = new PgPool({ connectionString });
    return drizzlePg(pgPool, { schema });
  }

  // Configure WebSocket constructor for Node.js < 22 environments (Vercel/Node 18-20)
  if (typeof globalThis.WebSocket === 'undefined') {
    neonConfig.webSocketConstructor = ws;
  }

  const neonPool = new NeonPool({ connectionString });
  return drizzleNeon(neonPool, { schema });
}

// Reuse a single Drizzle instance across Next.js hot reloads in development
const globalForDb = globalThis as unknown as {
  __tpDb?: ReturnType<typeof createDb>;
};

export const db = globalForDb.__tpDb ?? createDb();

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__tpDb = db;
}

export type Database = typeof db;
