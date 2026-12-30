import { PrismaClient as StandardPrismaClient } from '@prisma/client';

/**
 * Database Configuration — Dual Mode
 * 
 * WEB MODE (default):
 *   - Uses PostgreSQL via DATABASE_URL from .env
 *   - Standard Prisma Client from schema.prisma
 * 
 * DESKTOP MODE (ELECTRON_EMBEDDED=true):
 *   - Uses SQLite via DESKTOP_DATABASE_URL / DATABASE_URL set by Electron server-bridge
 *   - Prisma Client generated from schema.desktop.prisma (.prisma/desktop-client)
 *   - All JSON/array fields are stored as strings (handled by sqlite-helpers.js)
 */

let ClientClass = StandardPrismaClient;

if (process.env.ELECTRON_EMBEDDED === 'true') {
  try {
    const desktop = await import('../../node_modules/.prisma/desktop-client/index.js');
    ClientClass = desktop.PrismaClient;
    console.log('[Database] Loaded SQLite Desktop Prisma Client');
  } catch (err) {
    console.warn('[Database] Could not load desktop SQLite client, using standard:', err.message);
  }
}

let clientOptions = {};
if (process.env.ELECTRON_EMBEDDED === 'true') {
  const dbUrl = process.env.DESKTOP_DATABASE_URL || process.env.DATABASE_URL;
  if (dbUrl) {
    clientOptions = {
      datasources: {
        db: { url: dbUrl },
      },
    };
  }
}

const basePrisma = globalThis.prisma || new ClientClass(clientOptions);

const TRANSIENT_DB_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017']);
const isTransientDbError = (err) =>
  Boolean(
    TRANSIENT_DB_CODES.has(err?.code) ||
      /Can't reach database server|Server has closed the connection|ECONNRESET|ETIMEDOUT/i.test(
        String(err?.message || '')
      )
  );

const prisma =
  process.env.ELECTRON_EMBEDDED === 'true' || typeof basePrisma.$extends !== 'function'
    ? basePrisma
    : basePrisma.$extends({
        query: {
          async $allOperations({ args, query }) {
            let lastErr;
            for (let attempt = 0; attempt < 4; attempt++) {
              try {
                return await query(args);
              } catch (err) {
                lastErr = err;
                if (attempt < 3 && isTransientDbError(err)) {
                  await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
                  continue;
                }
                throw err;
              }
            }
            throw lastErr;
          },
        },
      });

if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = basePrisma;
}

export default prisma;
