// Runs an installed Chrome or Edge without a window. No packages needed (Node 22+).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function findBrowser() {
  const { CHROME_PATH, PROGRAMFILES = "", LOCALAPPDATA = "" } = process.env;
  const x86 = process.env["PROGRAMFILES(X86)"] ?? "";
  const found = [
    CHROME_PATH,
    `${PROGRAMFILES}/Google/Chrome/Application/chrome.exe`, `${x86}/Google/Chrome/Application/chrome.exe`, `${LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
    `${x86}/Microsoft/Edge/Application/msedge.exe`, `${PROGRAMFILES}/Microsoft/Edge/Application/msedge.exe`,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge", "/snap/bin/chromium",
  ].find(path => path && existsSync(path));
  if (!found) throw new Error("No Chrome, Edge or Chromium found. Install one, or set CHROME_PATH to its program file.");
  return found;
}

export async function openBrowser({ width = 1280, height = 800, flags = [] } = {}) {
  if (typeof WebSocket === "undefined") throw new Error("This needs Node 22 or newer.");
  const profile = mkdtempSync(join(tmpdir(), "web-animation-"));
  const child = spawn(findBrowser(), ["--headless=new",
    // Nothing but the page: Edge would sign in, start extensions and open windows of its own.
    "--disable-sync", "--disable-extensions", "--disable-component-extensions-with-background-pages", "--disable-default-apps", "--disable-background-networking",
    // A page that is covered stops drawing.
    "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
    "--disable-features=CalculateNativeWinOcclusion,msImplicitSignin,msForceBrowserSignIn,msEdgeWelcomePage", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio", "--allow-file-access-from-files", `--window-size=${width},${height}`, ...flags, "about:blank"], { stdio: "ignore" });
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    await wait(100);
    try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { /* still starting */ }
  }
  if (!port) { child.kill(); throw new Error("The browser didn't start."); }
  let closing = false;

  async function attach(target) {
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    const calls = new Map(), listeners = [];
    let id = 0;
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (!message.id) return listeners.forEach(listener => listener(message.method, message.params));
      const { resolve, reject } = calls.get(message.id);
      calls.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    };
    // A browser that goes away by itself never answers. Without this everything would end in silence.
    const gone = () => new Error("The browser closed by itself.");
    socket.onclose = () => { if (!closing) { calls.forEach(({ reject }) => reject(gone())); calls.clear(); } };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      if (socket.readyState > 1 && !closing) return reject(gone());
      calls.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    return {
      send,
      on: listener => listeners.push(listener),
      async run(expression) {
        const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
    };
  }
  return {
    async page() {
      const page = await attach(await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json());
      // It counts as looked at, whatever else opens in front of it.
      await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
      return page;
    },
    async close() {
      closing = true;
      const gone = new Promise(resolve => child.once("exit", resolve));
      try { (await attach(await (await fetch(`http://127.0.0.1:${port}/json/version`)).json())).send("Browser.close").catch(() => {}); } catch { child.kill(); }
      await Promise.race([gone, wait(3000)]);
      child.kill();
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temp folder */ }
    },
  };
}
