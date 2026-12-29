// Drives the installed desktop Chrome over its DevTools socket, with no packages.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function openChrome({ headless = true } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'ice-chrome-'));
  const flags = [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--window-size=1300,820', '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank'];
  if (headless) flags.unshift('--headless=new');
  const child = spawn(CHROME, flags, { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((done, fail) => {
    let text = '';
    child.stderr.on('data', (chunk) => {
      text += chunk;
      const found = text.match(/ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (found) done(`http://127.0.0.1:${found[1]}`);
    });
    child.on('exit', () => fail(new Error('Chrome closed early')));
  });
  return { endpoint, close: () => child.kill() };
}

export async function openPage(browser, url) {
  const target = await (await fetch(`${browser.endpoint}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done) => socket.addEventListener('open', done, { once: true }));
  let nextId = 1;
  const waiting = new Map();
  const page = { errors: [], requests: [] };
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { done, fail } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else done(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      page.errors.push(details.exception?.description ?? details.text);
    } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      page.errors.push(message.params.entry.text);
    } else if (message.method === 'Network.requestWillBeSent') page.requests.push(message.params.request.url);
  });
  page.send = (method, params = {}) => new Promise((done, fail) => {
    const id = nextId++;
    waiting.set(id, { done, fail });
    socket.send(JSON.stringify({ id, method, params }));
  });
  page.read = async (expression) => {
    const answer = await page.send('Runtime.evaluate', { expression, returnByValue: true });
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? 'page error');
    return answer.result.value;
  };
  page.waitFor = async (expression, ms = 60000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await page.read(expression)) return true;
    throw new Error(`timed out waiting for ${expression}`);
  };
  page.mouse = (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  page.key = async (key, code, down) => page.send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', key, code, windowsVirtualKeyCode: { ' ': 32, Enter: 13, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key] ?? key.toUpperCase().charCodeAt(0) });
  page.jpeg = async (quality) => Buffer.from((await page.send('Page.captureScreenshot', { format: 'jpeg', quality })).data, 'base64');
  for (const domain of ['Runtime', 'Log', 'Network', 'Page']) await page.send(`${domain}.enable`);
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.navigate', { url });
  return page;
}
