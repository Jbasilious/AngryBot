// `npm run dev`: the whole blackjack activity running locally with fast reloads. See readme.md.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, watch } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const GRADLE_VERSION = '7.6.4';
const JDK_VERSION = 17;

const activityDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(activityDir, '..');
const tools = path.join(root, '.dev');
const jdkDir = path.join(tools, 'jdk');
const gradleDir = path.join(tools, 'gradle');
const javaSources = path.join(root, 'src', 'main', 'java', 'blackjack');
const resources = path.join(root, 'src', 'main', 'resources');
const buildScript = path.join(root, 'build.gradle.kts');
const outDir = path.join(root, 'build', 'blackjack-dev');
const classes = path.join(outDir, 'classes');
const freshClasses = path.join(outDir, 'classes.next');
const classpathFile = path.join(outDir, 'classpath.txt');

const windows = process.platform === 'win32';
const log = (text) => console.log(`[dev] ${text}`);

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) throw new Error(`${path.basename(command)} failed`);
}

async function install(name, url, dir) {
  if (existsSync(dir)) return;
  log(`downloading ${name} into .dev/ (first run only)`);
  mkdirSync(tools, { recursive: true });
  const archive = `${dir}.download`;
  const staging = `${dir}.extracting`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name} download failed: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(archive));
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging);
  // Windows' own tar reads zip files; a tar found on PATH there may be GNU tar, which does not.
  const tar = windows ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
  run(tar, ['-xf', archive, '--strip-components=1', '-C', staging]);
  renameSync(staging, dir);
  rmSync(archive);
}

async function toolchain() {
  const os = { win32: 'windows', darwin: 'mac', linux: 'linux' }[process.platform];
  const arch = { x64: 'x64', arm64: 'aarch64' }[process.arch];
  await install(`Temurin JDK ${JDK_VERSION}`,
    `https://api.adoptium.net/v3/binary/latest/${JDK_VERSION}/ga/${os}/${arch}/jdk/hotspot/normal/eclipse`, jdkDir);
  await install(`Gradle ${GRADLE_VERSION}`,
    `https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip`, gradleDir);
  const macHome = path.join(jdkDir, 'Contents', 'Home');
  const home = existsSync(macHome) ? macHome : jdkDir;
  const bin = (tool) => path.join(home, 'bin', windows ? `${tool}.exe` : tool);
  return { home, java: bin('java'), javac: bin('javac') };
}

function dependencyJars(jdk) {
  const stale = !existsSync(classpathFile) || statSync(classpathFile).mtimeMs < statSync(buildScript).mtimeMs;
  if (stale) {
    log('resolving dependencies with Gradle (only after build.gradle.kts changes)');
    const launcher = path.join(gradleDir, 'lib', `gradle-launcher-${GRADLE_VERSION}.jar`);
    run(jdk.java, ['-cp', launcher, 'org.gradle.launcher.GradleMain', '--no-daemon', '-q', 'blackjackDevClasspath'], {
      cwd: root,
      env: { ...process.env, JAVA_HOME: jdk.home, GRADLE_USER_HOME: path.join(tools, 'gradle-home') },
    });
  }
  return readFileSync(classpathFile, 'utf8').split('\n').filter(Boolean).join(path.delimiter);
}

const jdk = await toolchain();
const jars = dependencyJars(jdk);

function compile() {
  rmSync(freshClasses, { recursive: true, force: true });
  const sources = readdirSync(javaSources).filter((file) => file.endsWith('.java')).map((file) => path.join(javaSources, file));
  const javac = spawn(jdk.javac, ['-encoding', 'UTF-8', '-d', freshClasses, '-cp', jars, ...sources], { stdio: 'inherit' });
  return new Promise((resolve) => javac.on('exit', (code) => resolve(code === 0)));
}

let vite = null;
let backend = null;

function startBackend() {
  const server = spawn(jdk.java, ['-cp', [classes, resources, jars].join(path.delimiter), 'blackjack.BlackjackServer'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  backend = server;
  return new Promise((listening) => {
    server.stdout.on('data', (chunk) => {
      process.stdout.write(chunk);
      if (String(chunk).includes('listening on port')) listening();
    });
    server.on('exit', (code) => {
      listening();
      if (backend !== server) return;
      backend = null;
      log(`game server stopped (exit code ${code}); save a Java file to start it again`);
    });
  });
}

function stopBackend() {
  const server = backend;
  backend = null;
  if (!server) return Promise.resolve();
  return new Promise((resolve) => {
    server.once('exit', resolve);
    server.kill();
  });
}

let building = false;
let changedWhileBuilding = false;

async function rebuild() {
  if (building) {
    changedWhileBuilding = true;
    return;
  }
  building = true;
  do {
    changedWhileBuilding = false;
    const started = Date.now();
    if (await compile()) {
      await stopBackend();
      rmSync(classes, { recursive: true, force: true, maxRetries: 5 });
      renameSync(freshClasses, classes);
      await startBackend();
      // A restarted server has forgotten every session and table, so open pages start over.
      vite?.ws.send({ type: 'full-reload' });
      log(`game server rebuilt and restarted in ${Date.now() - started} ms`);
    } else {
      log(backend ? 'compile failed; the previous game server keeps running' : 'compile failed; fix it and save again');
    }
  } while (changedWhileBuilding);
  building = false;
}

await rebuild();
if (process.argv.includes('--setup')) {
  await stopBackend();
  process.exit(0);
}

let pendingChange = null;
watch(javaSources, (event, file) => {
  if (!file?.endsWith('.java')) return;
  clearTimeout(pendingChange);
  pendingChange = setTimeout(rebuild, 150);
});

process.on('exit', () => backend?.kill());
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0));

vite = await createServer({ root: activityDir });
await vite.listen();
const page = vite.resolvedUrls.local[0];
log(`one player:   ${page}?name=Alice`);
log(`full table:   ${page}dev.html`);
