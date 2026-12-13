#!/usr/bin/env node
// Builds the offline desktop app in one step: installs dependencies when they are missing or out
// of date, builds the web app, packages it with electron-builder and, with --test, runs the
// desktop tests against the packaged app. The result is in desktop/release/.
//
//   npm run desktop                       installer for this computer (.dmg, .exe or AppImage)
//   npm run desktop -- --test             ...and test the packaged app
//   npm run desktop -- --arch universal   macOS: one app for Apple silicon and Intel
//   npm run desktop -- --dir              unpacked app only, faster, for a quick try
//
// Build on the platform you want the app for: macOS apps can only be built on a Mac, and the
// Windows installer is built most reliably on Windows. The GitHub Actions workflow
// (.github/workflows/desktop.yml) builds both on GitHub's own Mac and Windows machines.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = join(ROOT, 'desktop');
const RELEASE = join(DESKTOP, 'release');

const PLATFORMS = { darwin: 'mac', win32: 'win', linux: 'linux' };
const ARCHES = ['x64', 'arm64', 'universal'];
const INSTALLERS = { mac: ['.dmg'], win: ['.exe'], linux: ['.AppImage'] };

const USAGE = `Usage: npm run desktop -- [options]

  --platform <mac|win|linux>  what to build for (default: this computer)
  --arch <x64|arm64|universal>  processor (default: this computer's; universal is macOS only)
  --dir                       unpacked app only, no installer
  --test                      run the desktop tests against the packaged app
  --skip-install              do not run npm ci, even when dependencies look out of date
  -h, --help                  show this help`;

function fail(message) {
  console.error(`\nbuild-desktop: ${message}`);
  process.exit(1);
}

let options;
try {
  ({ values: options } = parseArgs({
    options: {
      platform: { type: 'string' },
      arch: { type: 'string' },
      dir: { type: 'boolean', default: false },
      test: { type: 'boolean', default: false },
      'skip-install': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  }));
} catch (error) {
  fail(`${error.message}\n\n${USAGE}`);
}
if (options.help) {
  console.log(USAGE);
  process.exit(0);
}

const host = PLATFORMS[process.platform];
if (!host) fail(`unsupported operating system: ${process.platform}`);
const platform = options.platform ?? host;
if (!INSTALLERS[platform]) fail(`--platform must be one of: ${Object.keys(INSTALLERS).join(', ')}`);
const arch = options.arch ?? process.arch;
if (!ARCHES.includes(arch)) fail(`--arch must be one of: ${ARCHES.join(', ')}`);
if (arch === 'universal' && platform !== 'mac') fail('--arch universal is for macOS only');
if (platform === 'mac' && host !== 'mac') fail('macOS apps can only be built on a Mac.');
if (platform === 'win' && host !== 'win') {
  console.warn('build-desktop: building for Windows here needs Wine installed; the CI workflow does not.');
} else if (platform !== host) {
  console.warn(
    `build-desktop: building for ${platform} on ${host} may fail; build on ${platform} or use CI.`,
  );
}
if (options.test && platform !== host) fail('--test needs an app built for this computer.');

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12))
  fail(`Node.js 22.12+ is required (this is ${process.version}).`);

/** Runs a command, streaming its output, and stops the build if it fails. */
function run(command, args, { cwd = ROOT, env } = {}) {
  console.log(`\n> ${command} ${args.join(' ')}${cwd === ROOT ? '' : `   (in ${relative(ROOT, cwd)}/)`}`);
  const settings = { cwd, stdio: 'inherit', env: { ...process.env, ...env } };
  // npm and npx are .cmd scripts on Windows, which only run through a shell. Node.js wants the
  // shell given one command line, so quote each argument into it.
  const result =
    process.platform === 'win32'
      ? spawnSync(
          [command, ...args].map((a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(' '),
          {
            ...settings,
            shell: true,
          },
        )
      : spawnSync(command, args, settings);
  if (result.error) fail(`could not run ${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${command} ${args.join(' ')} failed (exit code ${result.status}).`);
}

/** True when node_modules is missing or older than package-lock.json (npm records each install). */
function needsInstall(dir) {
  const lock = join(dir, 'package-lock.json');
  const installed = join(dir, 'node_modules', '.package-lock.json');
  return !existsSync(installed) || statSync(installed).mtimeMs < statSync(lock).mtimeMs;
}

// 1. Dependencies, for the web app and for the desktop shell.
for (const dir of [ROOT, DESKTOP]) {
  if (options['skip-install']) break;
  if (needsInstall(dir)) run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: dir });
}

// 2. The web app, which the desktop app bundles.
run('npm', ['run', 'build']);

// 3. Package it. The release folder is emptied first so it only holds this build.
rmSync(RELEASE, { recursive: true, force: true });
run(
  'npx',
  [
    'electron-builder',
    '--config',
    'electron-builder.config.mjs',
    `--${platform}`,
    `--${arch}`,
    ...(options.dir ? ['--dir'] : []),
    // Never upload anything: the config has no publish target, and CI must not guess one.
    '--publish',
    'never',
  ],
  // Ad-hoc signing comes from the config. Without this, electron-builder would pick up any
  // signing certificate in the keychain, which should be a deliberate choice (see README).
  { cwd: DESKTOP, env: { CSC_IDENTITY_AUTO_DISCOVERY: 'false' } },
);

/** The packaged app's executable in desktop/release, for the tests. */
function packagedExecutable() {
  const folders = readdirSync(RELEASE).filter((name) => statSync(join(RELEASE, name)).isDirectory());
  const candidates = folders.flatMap((folder) => {
    if (platform === 'mac') {
      return [join(RELEASE, folder, 'Online Omnichord.app', 'Contents', 'MacOS', 'Online Omnichord')];
    }
    if (platform === 'win') return [join(RELEASE, folder, 'Online Omnichord.exe')];
    return [join(RELEASE, folder, 'online-omnichord')];
  });
  const found = candidates.filter((path) => existsSync(path));
  if (found.length === 0) fail(`no packaged app found in ${relative(ROOT, RELEASE)}/`);
  return found[0];
}

// 4. Optionally, test the packaged app exactly as it will be installed.
if (options.test) {
  const executable = packagedExecutable();
  const headless = process.platform === 'linux' && !process.env.DISPLAY;
  const playwright = ['playwright', 'test', '-c', 'desktop/playwright.config.ts'];
  run(headless ? 'xvfb-run' : 'npx', headless ? ['-a', 'npx', ...playwright] : playwright, {
    env: { DESKTOP_APP: executable },
  });
}

// 5. Say where the result is.
const outputs = options.dir
  ? readdirSync(RELEASE).filter((name) => statSync(join(RELEASE, name)).isDirectory())
  : readdirSync(RELEASE).filter((name) => INSTALLERS[platform].some((ext) => name.endsWith(ext)));
if (outputs.length === 0) fail(`electron-builder finished but wrote nothing to ${relative(ROOT, RELEASE)}/`);
console.log(`\nDesktop app built (${platform}, ${arch}):`);
for (const name of outputs) console.log(`  ${relative(ROOT, join(RELEASE, name))}`);
