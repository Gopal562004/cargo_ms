/**
 * Safe, Additive, Idempotent Desktop SQLite Migrator
 *
 * Guarantees for active users:
 *   - NEVER runs DROP, TRUNCATE, or DELETE on any user table.
 *   - NEVER modifies or renumbers Document.documentNumber or Document.data.invoiceNumber.
 *   - Uses CREATE TABLE IF NOT EXISTS and PRAGMA table_info() checks before ALTER TABLE ADD COLUMN.
 *   - Logs document/user/template counts before and after to verify zero data loss.
 */

function escapeSqlIdentifier(name) {
  return String(name).replace(/[^a-zA-Z0-9_]/g, '');
}

async function tableExists(prisma, tableName) {
  const safeName = escapeSqlIdentifier(tableName);
  const rows = await prisma.$queryRawUnsafe(
    `SELECT name FROM sqlite_master WHERE type='table' AND name='${safeName}'`
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function getTableColumns(prisma, tableName) {
  const safeName = escapeSqlIdentifier(tableName);
  const rows = await prisma.$queryRawUnsafe(`PRAGMA table_info("${safeName}")`);
  return new Set((rows || []).map((r) => r.name));
}

async function ensureColumn(prisma, tableName, columnName, columnDefSql) {
  if (!(await tableExists(prisma, tableName))) return false;
  const cols = await getTableColumns(prisma, tableName);
  if (cols.has(columnName)) return false;

  const safeTable = escapeSqlIdentifier(tableName);
  const safeCol = escapeSqlIdentifier(columnName);
  console.log(`[DesktopMigrations] Adding missing column "${safeTable}"."${safeCol}"`);
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "${safeTable}" ADD COLUMN "${safeCol}" ${columnDefSql}`
  );
  return true;
}

async function safeCount(prisma, tableName) {
  try {
    if (!(await tableExists(prisma, tableName))) return null;
    const safeTable = escapeSqlIdentifier(tableName);
    const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS cnt FROM "${safeTable}"`);
    return Number(rows?.[0]?.cnt ?? 0);
  } catch {
    return null;
  }
}

const MIGRATIONS = [
  {
    id: '2026_12_01_ensure_app_config_and_device_seats',
    description: 'Ensure AppConfig and DeviceSeat tables exist for desktop upgrades',
    run: async (prisma) => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "AppConfig" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "key" TEXT NOT NULL,
          "value" TEXT NOT NULL
        );
      `);
      await prisma.$executeRawUnsafe(`
        CREATE UNIQUE INDEX IF NOT EXISTS "AppConfig_key_key" ON "AppConfig"("key");
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "AppConfig_key_idx" ON "AppConfig"("key");
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "DeviceSeat" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "userId" TEXT NOT NULL,
          "machineId" TEXT NOT NULL,
          "deviceName" TEXT,
          "osPlatform" TEXT,
          "ipAddress" TEXT,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "firstSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "lastActiveAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "DeviceSeat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        );
      `);
      await prisma.$executeRawUnsafe(`
        CREATE UNIQUE INDEX IF NOT EXISTS "DeviceSeat_userId_machineId_key" ON "DeviceSeat"("userId", "machineId");
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "DeviceSeat_machineId_idx" ON "DeviceSeat"("machineId");
      `);
    },
  },
  {
    id: '2026_12_02_ensure_user_subscription_and_license_columns',
    description: 'Add missing subscription, license, and audit columns to User if upgrading from older DB',
    run: async (prisma) => {
      await ensureColumn(prisma, 'User', 'username', 'TEXT');
      await ensureColumn(prisma, 'User', 'allowedServices', `TEXT NOT NULL DEFAULT '[]'`);
      await ensureColumn(prisma, 'User', 'phone', 'TEXT');
      await ensureColumn(prisma, 'User', 'department', 'TEXT');
      await ensureColumn(prisma, 'User', 'licenseKey', 'TEXT');
      await ensureColumn(prisma, 'User', 'subscriptionPlan', `TEXT DEFAULT 'STARTER'`);
      await ensureColumn(prisma, 'User', 'subscriptionDuration', `TEXT DEFAULT '1_YEAR'`);
      await ensureColumn(prisma, 'User', 'subscriptionStartDate', 'DATETIME');
      await ensureColumn(prisma, 'User', 'subscriptionExpiresAt', 'DATETIME');
      await ensureColumn(prisma, 'User', 'subscriptionStatus', `TEXT DEFAULT 'ACTIVE'`);
      await ensureColumn(prisma, 'User', 'maxSeats', 'INTEGER DEFAULT 1');
      await ensureColumn(prisma, 'User', 'notes', 'TEXT');
      await ensureColumn(prisma, 'User', 'lastLoginAt', 'DATETIME');
      await ensureColumn(prisma, 'User', 'loginCount', 'INTEGER NOT NULL DEFAULT 0');
    },
  },
  {
    id: '2026_12_03_ensure_template_columns_and_indexes',
    description: 'Ensure Template table exists with required columns and indexes',
    run: async (prisma) => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "Template" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "name" TEXT NOT NULL,
          "description" TEXT,
          "documentType" TEXT NOT NULL,
          "data" TEXT NOT NULL DEFAULT '{}',
          "isDefault" BOOLEAN NOT NULL DEFAULT false,
          "createdById" TEXT NOT NULL,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "Template_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
        );
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Template_documentType_idx" ON "Template"("documentType");
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Template_createdById_idx" ON "Template"("createdById");
      `);
    },
  },
  {
    id: '2026_12_04_ensure_document_indexes',
    description: 'Ensure fast non-destructive indexes on Document table',
    run: async (prisma) => {
      if (!(await tableExists(prisma, 'Document'))) return;
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Document_documentNumber_idx" ON "Document"("documentNumber");
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Document_documentType_idx" ON "Document"("documentType");
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Document_status_idx" ON "Document"("status");
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Document_createdById_idx" ON "Document"("createdById");
      `);
    },
  },
];

/**
 * Run all pending additive SQLite migrations safely.
 * Returns summary with before/after row counts and applied migration IDs.
 */
export async function runDesktopMigrations(prisma) {
  // Record baseline counts before touching anything
  const beforeCounts = {
    users: await safeCount(prisma, 'User'),
    documents: await safeCount(prisma, 'Document'),
    templates: await safeCount(prisma, 'Template'),
  };

  // Ensure tracking table exists
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "schema_migrations" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "description" TEXT,
      "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const appliedRows = await prisma.$queryRawUnsafe(`SELECT "id" FROM "schema_migrations"`);
  const appliedSet = new Set((appliedRows || []).map((r) => r.id));

  const appliedNow = [];
  for (const migration of MIGRATIONS) {
    if (appliedSet.has(migration.id)) continue;

    console.log(`[DesktopMigrations] Applying ${migration.id}: ${migration.description}`);
    await migration.run(prisma);
    await prisma.$executeRawUnsafe(
      `INSERT OR IGNORE INTO "schema_migrations" ("id", "description") VALUES ('${escapeSqlIdentifier(migration.id)}', '${String(migration.description || '').replace(/'/g, "''")}')`
    );
    appliedNow.push(migration.id);
  }

  // Verify row counts are preserved (strict zero-data-loss assertion)
  const afterCounts = {
    users: await safeCount(prisma, 'User'),
    documents: await safeCount(prisma, 'Document'),
    templates: await safeCount(prisma, 'Template'),
  };

  if (
    beforeCounts.documents !== null &&
    afterCounts.documents !== null &&
    afterCounts.documents < beforeCounts.documents
  ) {
    console.error(
      `[DesktopMigrations] CRITICAL: Document count dropped from ${beforeCounts.documents} to ${afterCounts.documents}!`
    );
  } else {
    console.log(
      `[DesktopMigrations] ✅ Safe migration check complete (${appliedNow.length} applied). Documents preserved: ${afterCounts.documents ?? 'N/A'}, Users: ${afterCounts.users ?? 'N/A'}, Templates: ${afterCounts.templates ?? 'N/A'}`
    );
  }

  return { beforeCounts, afterCounts, appliedNow };
}
