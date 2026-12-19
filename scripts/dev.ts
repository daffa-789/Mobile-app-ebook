/**
 * Runner Mode Pengembangan (Dev Environment) — Mobile-app-ebook.
 *
 * Rombak 29 Nov 2026: frontend kini satu aplikasi Next.js (App Router) di
 * root repo — landing page + admin dashboard sekaligus. `npm run dev`
 * menyalakan dua proses:
 *   1. Express API backend-only di PORT (default 5000) — flag
 *      VITE_MIDDLEWARE tidak dipakai lagi karena Vite sudah pensiun.
 *   2. `next dev` di port 3000; /api diproxy ke Express lewat rewrite
 *      di next.config.ts (hanya saat NODE_ENV=development).
 *
 * Tetap membebaskan port 3000/5000 jika tertahan proses lain, dan
 * menangani proses child spawn dengan pembersihan sinyal
 * (SIGINT/SIGTERM/SIGHUP).
 */

import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { probePort } from './lib/portProbe.ts';
import dotenv from 'dotenv';
import pc from 'picocolors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.resolve(rootDir, '.env') });

const systemRoot = process.env.SystemRoot || 'C:\\Windows';
const system32 = path.join(systemRoot, 'System32');
const env = { ...process.env };
if (process.platform === 'win32') {
  const currentPath = env.PATH || env.Path || '';
  if (!currentPath.toLowerCase().includes('system32')) {
    env.PATH = `${system32};${currentPath}`;
  }
}

async function freePorts(ports = [3000, 5000]) {
  if (process.platform !== 'win32') return;
  for (const port of ports) {
    const isBusy = await probePort(port);
    if (!isBusy) continue;
    console.log(pc.yellow(`[DEV] Port ${port} terikat proses lain. Memeriksa pemilik port...`));
    try {
      const ps = spawn(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `$conns = Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue; ` +
            `foreach ($c in $conns) { ` +
            `$p = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue; ` +
            `if ($p -and $p.ProcessName -eq 'node') { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; Write-Output ("KILL " + $p.Id + " " + $p.ProcessName) } ` +
            `elseif ($p) { Write-Output ("SKIP " + $p.Id + " " + $p.ProcessName) } }`,
        ],
        { stdio: 'pipe' },
      );
      let out = '';
      ps.stdout.on('data', (d) => {
        out += d.toString();
      });
      await new Promise((resolve) => ps.on('close', resolve));
      for (const line of out
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)) {
        if (line.startsWith('KILL')) {
          console.log(pc.yellow(`[DEV]   → proses node dihentikan: PID ${line.slice(5)}`));
        } else if (line.startsWith('SKIP')) {
          console.log(pc.yellow(`[DEV]   → dilewati, bukan proses node: PID ${line.slice(5)}`));
        }
      }
      await new Promise((r) => setTimeout(r, 800));
    } catch {}
  }
}

const nodeExec = process.execPath;
const serverScript = path.resolve(rootDir, 'server', 'server.ts');
const nextBin = path.resolve(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next');

async function startDev() {
  console.log(pc.green('⚡ [DATABASE] Menggunakan Database Cloud Supabase (Skripsi_Project)'));
  console.log(pc.cyan('   Mode dua proses: Next.js dev (3000) + Express API (5000).'));

  await freePorts([3000, 5000]);

  const watchPath = path.resolve(rootDir, 'server');
  const serverProc = spawn(nodeExec, [`--watch-path=${watchPath}`, serverScript], {
    cwd: rootDir,
    env: { ...env, NODE_ENV: 'development' },
    stdio: 'inherit',
  });

  const nextProc = spawn(nodeExec, [nextBin, 'dev', '-p', '3000'], {
    cwd: rootDir,
    env: { ...env, NODE_ENV: 'development' },
    stdio: 'inherit',
  });

  const killTree = (child: import('node:child_process').ChildProcess) => {
    if (!child || !child.pid) return;
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGKILL');
      }
    } catch {}
  };

  let isCleaningUp = false;
  const cleanup = () => {
    if (isCleaningUp) return;
    isCleaningUp = true;
    console.log(pc.yellow('\n[DEV] Menghentikan layanan...'));
    killTree(serverProc);
    killTree(nextProc);
    setTimeout(() => process.exit(0), 300);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('exit', cleanup);

  const onChildClose = (name: string) => (code: number | null) => {
    if (!isCleaningUp && code !== 0 && code !== 3221225786 && code !== null) {
      console.error(pc.red(`[DEV] ${name} berhenti (kode ${code}).`));
    }
  };

  serverProc.on('close', onChildClose('Server Express'));
  nextProc.on('close', onChildClose('Next.js dev'));
}

startDev();
