const { app } = require('electron');
const { fork, execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');

let serverProcess = null;
let serverPort = null;

/**
 * Find an available port on the system.
 */
function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

/**
 * Get the user data directory where the SQLite database and config files are stored.
 */
function getDataDir() {
  const dataDir = path.join(app.getPath('userData'), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return dataDir;
}

/**
 * Get the default storage root directory for saved documents (PDFs/JSONs).
 */
function getDefaultStorageRoot() {
  const storageRoot = path.join(app.getPath('documents'), 'CargoArchive');
  if (!fs.existsSync(storageRoot)) {
    fs.mkdirSync(storageRoot, { recursive: true });
  }
  return storageRoot;
}

/**
 * Start the embedded Express server as a child process.
 * Sets up environment variables for SQLite and storage paths.
 */
async function startEmbeddedServer() {
  const port = await findFreePort();
  serverPort = port;

  const dataDir = getDataDir();
  const dbPath = path.join(dataDir, 'cargo_data.db');
  const storageRoot = getDefaultStorageRoot();

  // If database doesn't exist or is empty (<32KB without tables), seed from template desktop.db
  const candidateTemplates = [
    path.join(process.resourcesPath, 'server', 'prisma', 'desktop.db'),
    path.join(process.resourcesPath, 'app.asar.unpacked', 'server', 'prisma', 'desktop.db'),
    path.join(__dirname, '..', 'server', 'prisma', 'desktop.db'),
    path.join(app.getAppPath(), 'server', 'prisma', 'desktop.db'),
  ];
  const templateDb = candidateTemplates.find((p) => {
    try {
      return fs.existsSync(p) && fs.statSync(p).size > 32768;
    } catch {
      return false;
    }
  });

  let isDbEmptyOrInvalid = !fs.existsSync(dbPath);
  if (!isDbEmptyOrInvalid) {
    try {
      const stats = fs.statSync(dbPath);
      // Valid pre-seeded DB is >160KB. If <32KB it is an empty SQLite header (0 tables)
      if (stats.size < 32768) {
        isDbEmptyOrInvalid = true;
      }
    } catch {
      isDbEmptyOrInvalid = true;
    }
  }

  if (templateDb && isDbEmptyOrInvalid) {
    console.log(`[ServerBridge] Initializing SQLite database from template: ${templateDb} -> ${dbPath}`);
    try {
      if (fs.existsSync(dbPath)) {
        try { fs.unlinkSync(dbPath); } catch {}
      }
      fs.copyFileSync(templateDb, dbPath);
      console.log(`[ServerBridge] ✅ Database initialized successfully (${fs.statSync(dbPath).size} bytes)`);
    } catch (err) {
      console.warn('[ServerBridge] Failed to copy template database:', err.message);
    }
  } else if (!isDbEmptyOrInvalid) {
    // Existing user DB detected — create automatic pre-upgrade backup when app version changes
    try {
      const currentVersion = app.getVersion ? app.getVersion() : 'unknown';
      const versionMarkerPath = path.join(dataDir, '.last_app_version');
      let lastVersion = '';
      if (fs.existsSync(versionMarkerPath)) {
        lastVersion = fs.readFileSync(versionMarkerPath, 'utf8').trim();
      }
      if (lastVersion !== currentVersion) {
        const backupsDir = path.join(dataDir, 'backups');
        if (!fs.existsSync(backupsDir)) {
          fs.mkdirSync(backupsDir, { recursive: true });
        }
        const safeVer = (lastVersion || 'pre-upgrade').replace(/[^a-zA-Z0-9._-]/g, '_');
        const ts = new Date().toISOString().replace(/[:.]/g, '-');
        const backupPath = path.join(backupsDir, `cargo_data_backup_v${safeVer}_${ts}.db`);
        fs.copyFileSync(dbPath, backupPath);
        console.log(`[ServerBridge] 🛡️ Pre-upgrade DB backup saved: ${backupPath}`);

        // Keep only the 10 most recent backups to avoid filling disk
        const existingBackups = fs
          .readdirSync(backupsDir)
          .filter((f) => f.startsWith('cargo_data_backup_') && f.endsWith('.db'))
          .sort();
        while (existingBackups.length > 10) {
          const oldest = existingBackups.shift();
          try {
            fs.unlinkSync(path.join(backupsDir, oldest));
          } catch {}
        }
      }
      fs.writeFileSync(versionMarkerPath, currentVersion, 'utf8');
    } catch (backupErr) {
      console.warn('[ServerBridge] Pre-upgrade backup warning:', backupErr.message);
    }
  } else if (!templateDb) {
    console.warn('[ServerBridge] ⚠️ Template desktop.db not found in candidate paths');
  }

  // Determine the server entry point path
  let serverEntryPath;
  let serverNodeModulesPath;
  if (app.isPackaged) {
    const candidatePaths = [
      path.join(process.resourcesPath, 'app.asar.unpacked', 'server', 'src', 'server.js'),
      path.join(process.resourcesPath, 'server', 'src', 'server.js'),
      path.join(__dirname, '..', 'server', 'src', 'server.js'),
    ];
    serverEntryPath = candidatePaths.find(p => fs.existsSync(p)) || candidatePaths[0];

    const candidateModules = [
      path.join(process.resourcesPath, 'app.asar.unpacked', 'server', 'node_modules'),
      path.join(process.resourcesPath, 'server', 'node_modules'),
      path.join(process.resourcesPath, 'app.asar', 'server', 'node_modules'),
    ];
    serverNodeModulesPath = candidateModules.find(p => fs.existsSync(p)) || candidateModules[0];
  } else {
    serverEntryPath = path.join(__dirname, '..', 'server', 'src', 'server.js');
    serverNodeModulesPath = path.join(__dirname, '..', 'server', 'node_modules');
  }

  console.log(`[ServerBridge] Starting embedded server on port ${port}`);
  console.log(`[ServerBridge] Database: ${dbPath}`);
  console.log(`[ServerBridge] Storage: ${storageRoot}`);
  console.log(`[ServerBridge] Entry: ${serverEntryPath}`);

  // Stable persistent secret across desktop restarts
  const secretFile = path.join(dataDir, '.desktop_secret');
  let desktopSecret;
  if (fs.existsSync(secretFile)) {
    try {
      desktopSecret = fs.readFileSync(secretFile, 'utf8').trim();
    } catch {}
  }
  if (!desktopSecret) {
    desktopSecret = 'cargo-ms-desktop-secret-' + Math.random().toString(36).substring(2) + Date.now().toString(36);
    try {
      fs.writeFileSync(secretFile, desktopSecret, 'utf8');
    } catch {}
  }

  return new Promise((resolve) => {
    let resolved = false;
    const safeResolve = (p) => {
      if (!resolved) {
        resolved = true;
        resolve(p);
      }
    };

    try {
      // Fork the Express server as a child process with pure Node mode
      serverProcess = fork(serverEntryPath, [], {
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          NODE_PATH: serverNodeModulesPath,
          EMBEDDED_PORT: String(port),
          PORT: String(port),
          ELECTRON_EMBEDDED: 'true',
          DATABASE_URL: `file:${dbPath}`,
          DESKTOP_DATABASE_URL: `file:${dbPath}`,
          DESKTOP_TEMPLATE_DB: templateDb || '',
          STORAGE_ROOT: storageRoot,
          CLOUD_API_URL: process.env.CLOUD_API_URL || 'https://cargo-ms.onrender.com/api',
          JWT_SECRET: desktopSecret + '-access',
          JWT_REFRESH_SECRET: desktopSecret + '-refresh',
          JWT_EXPIRES_IN: '30d',
          JWT_REFRESH_EXPIRES_IN: '60d',
          NODE_ENV: 'production',
        },
        stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
      });

      // Listen for the server ready signal
      serverProcess.on('message', (msg) => {
        if (msg && msg.type === 'SERVER_READY') {
          console.log(`[ServerBridge] ✅ Server ready on port ${msg.port}`);
          safeResolve(msg.port);
        }
      });

      serverProcess.stdout?.on('data', (data) => {
        console.log(`[Server] ${data.toString().trim()}`);
      });

      serverProcess.stderr?.on('data', (data) => {
        console.error(`[Server Error] ${data.toString().trim()}`);
      });

      serverProcess.on('error', (err) => {
        console.error('[ServerBridge] Failed to start server:', err.message);
        safeResolve(port);
      });

      serverProcess.on('exit', (code) => {
        console.log(`[ServerBridge] Server process exited with code ${code}`);
        serverProcess = null;
        safeResolve(port);
      });
    } catch (err) {
      console.error('[ServerBridge] Exception starting server fork:', err);
      safeResolve(port);
    }

    // Timeout fallback: never block window creation
    setTimeout(() => {
      safeResolve(port);
    }, 4000);
  });
}

/**
 * Gracefully stop the embedded server and WAIT until its process exits
 * so SQLite & file locks are fully released before updates/restarts.
 */
async function stopEmbeddedServer() {
  if (!serverProcess) {
    serverPort = null;
    return;
  }

  const proc = serverProcess;
  const pid = proc.pid;
  serverProcess = null;
  serverPort = null;

  if (proc.killed || proc.exitCode !== null) {
    return;
  }

  console.log(`[ServerBridge] Stopping embedded server (PID ${pid})...`);

  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        resolve();
      }
    };

    const timeout = setTimeout(() => {
      console.warn(`[ServerBridge] Embedded server (PID ${pid}) did not exit in time; force terminating...`);
      try {
        if (process.platform === 'win32' && pid) {
          execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          proc.kill('SIGKILL');
        }
      } catch {}
      finish();
    }, 3000);

    proc.once('exit', () => {
      console.log(`[ServerBridge] ✅ Embedded server (PID ${pid}) exited cleanly`);
      finish();
    });

    try {
      // Ask child server to run graceful Prisma disconnect first
      if (proc.connected) {
        proc.send({ type: 'SHUTDOWN' });
      }
      proc.kill('SIGTERM');
    } catch {
      finish();
    }
  });
}

/**
 * Get the current server port.
 */
function getServerPort() {
  return serverPort;
}

module.exports = { startEmbeddedServer, stopEmbeddedServer, getServerPort };
