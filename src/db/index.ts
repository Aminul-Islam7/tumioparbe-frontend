import { neon, Pool } from '@neondatabase/serverless';
import { drizzle as drizzleHttp } from 'drizzle-orm/neon-http';
import { drizzle as drizzleServerless } from 'drizzle-orm/neon-serverless';
import * as schema from './schema';

const connectionString =
    process.env.DATABASE_URL || 'postgresql://placeholder:placeholder@localhost:5432/tumioparbe';

/**
 * Primary Neon WebSocket Pool client supporting interactive PostgreSQL transactions (`db.transaction`).
 * Used for payment fulfillment, enrollment creation, and atomic Meet session locks.
 */
const pool = new Pool({ connectionString });
export const db = drizzleServerless(pool, { schema });

/**
 * Lightweight Neon HTTP client for fast single-shot reads (optional helper).
 */
const sqlClient = neon(connectionString);
export const dbHttp = drizzleHttp(sqlClient, { schema });

export type Database = typeof db;
