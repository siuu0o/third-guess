// docs/report/report.html → docs/report.pdf
// 사용: node docs/report/build-pdf.mjs [--name 이름] [--id 학번] [--browser 브라우저경로] [--out 파일] [--pages 1-3]
// 이름·학번을 생략하면 표지에 빈칸(밑줄)을 남긴다. Microsoft Edge 또는 Chrome(헤드리스)이 필요하다.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith('--') ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), []));
const browser = args.browser ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
if (!browser) throw new Error('Edge 또는 Chrome을 찾지 못했습니다. --browser로 경로를 지정하세요.');

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fill = (value) => (value ? escape(value) : '<span class="blank"></span>');
const html = readFileSync(join(here, 'report.html'), 'utf8')
  .replace('{{NAME}}', fill(args.name))
  .replace('{{STUDENT_ID}}', fill(args.id));
const temp = join(here, '.report-print.html');
writeFileSync(temp, html);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'report-pdf-'));
const port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
try {
  let targets;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0; const pending = new Map();
  ws.addEventListener('message', (m) => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } });
  const send = (method, params = {}) => new Promise((r) => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable');
  await send('Page.navigate', { url: pathToFileURL(temp).href });
  await sleep(2500);
  const footer = '<div style="width:100%;font-size:7.5pt;color:#888;font-family:Malgun Gothic,sans-serif;padding:0 16mm;display:flex;justify-content:space-between"><span>THE THIRD GUESS · Term Project 보고서</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>';
  const pdf = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, pageRanges: args.pages ?? '', headerTemplate: '<div></div>', footerTemplate: footer });
  if (!pdf.result) throw new Error(JSON.stringify(pdf.error));
  const out = args.out ?? join(here, '..', 'report.pdf');
  writeFileSync(out, Buffer.from(pdf.result.data, 'base64'));
  console.log(`생성: ${out}`);
  ws.close();
} finally {
  proc.kill(); await sleep(500);
  rmSync(temp, { force: true });
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
