const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const electronPath = require('electron');

const env = { ...process.env, NODE_ENV: process.env.NODE_ENV || 'development' };
const extraArgs = process.argv.slice(2);
const args = ['.', ...extraArgs];

if (process.platform === 'linux') {
  env.ELECTRON_DISABLE_SANDBOX = '1';
  if (!args.includes('--no-sandbox')) {
    args.push('--no-sandbox');
  }

  // Force X11 on Linux to prevent Wayland GTK print dialog crashes (Broken pipe)
  delete env.WAYLAND_DISPLAY;
  if (!args.some(a => a.startsWith('--ozone-platform='))) {
    args.push('--ozone-platform=x11');
  }

  // Suppress harmless Linux Mesa/OpenGL VSync driver diagnostic messages
  if (!args.some(a => a.startsWith('--log-level='))) {
    args.push('--log-level=3');
  }
}

const child = spawn(electronPath, args, {
  stdio: 'inherit',
  env
});

child.on('close', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});

process.on('SIGINT', () => {
  child.kill('SIGINT');
});

process.on('SIGTERM', () => {
  child.kill('SIGTERM');
});
