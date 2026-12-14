import 'dotenv/config';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

// If Docker is available, start the local translation service automatically.
if (!process.env.TRANSLATE_URL && process.env.TRANSLATE_AUTO_START !== '0') {
  const hasDocker = spawnSync('docker', ['compose', 'version'], {
    stdio: 'ignore',
    timeout: 5000
  });
  if (hasDocker.status === 0) {
    const translator = spawn('docker', ['compose', 'up', '-d', 'translator'], {
      cwd: root,
      stdio: 'inherit'
    });
    translator.on('error', () => console.warn('Local translator could not start.'));
    translator.on('exit', code => {
      if (code !== 0) console.warn('Start Docker Desktop to enable automatic translation.');
    });
  } else {
    console.warn('Translation: install Docker Desktop or set TRANSLATE_URL in .env.');
  }
}
await import('../server.js');
