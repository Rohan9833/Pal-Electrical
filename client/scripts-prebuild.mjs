// In GitHub Actions (APK build) generate Android icons/splash from the
// final logo before Vite/Capacitor run. Skipped on Vercel/local web builds.
import { spawnSync } from 'node:child_process';
if (process.env.GITHUB_ACTIONS === 'true') {
  let r = spawnSync('python3', ['scripts-generate-android-icons.py'], { stdio: 'inherit' });
  if (r.status !== 0) {
    spawnSync('pip', ['install', '--quiet', 'pillow'], { stdio: 'inherit' });
    r = spawnSync('python3', ['scripts-generate-android-icons.py'], { stdio: 'inherit' });
  }
  if (r.status !== 0) { console.error('Android icon generation failed'); process.exit(1); }
}
