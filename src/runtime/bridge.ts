/**
 * The `vonmini` API that custom HTML apps can call. The app runs sandboxed (WebView / iframe)
 * and talks to the host only through postMessage; the host decides how each call is served.
 */
import { local, runAction, type RouteContext } from '../ai/hybrid';
import { reportRuntimeError } from '../chat/customJobs';
import { kvGet, kvSet } from '../storage/store';
import { drawPicture } from '../media/images';
import { pickPhoto } from '../media/photos';
import type { ImageData } from '../ai/types';
import { voiceReply, type Turn } from '../voice/cascade';
import { listen } from '../voice/stt';
import { speak, stopSpeaking } from '../voice/tts';
import type { Theme } from '../ui/theme';
import type { AppDesign } from '../spec/types';
import { COMIC_FONT_TTF_BASE64 } from './comicFont';

export interface BridgeRequest {
  __vm: true;
  id: number;
  method: 'ai' | 'store.get' | 'store.set' | 'listen' | 'speak' | 'stopSpeaking' | 'converse' | 'photo' | 'image' | 'error' | 'alive';
  args: unknown[];
}

/** Images an app passed in (data URLs, one or a list), as base64 for the model; at most 3. */
function dataUrls(v: unknown): ImageData[] {
  const list = Array.isArray(v) ? v : v ? [v] : [];
  return list
    .filter((x): x is string => typeof x === 'string' && x.startsWith('data:image/'))
    .slice(0, 3)
    .map((u) => {
      const [head, data] = u.split(',', 2);
      return { mimeType: head.slice(5).split(';')[0], data };
    });
}

export function isBridgeRequest(v: unknown): v is BridgeRequest {
  return !!v && typeof v === 'object' && (v as BridgeRequest).__vm === true && typeof (v as BridgeRequest).id === 'number';
}

export async function handleBridge(
  appId: string,
  req: BridgeRequest,
  ctx: RouteContext,
): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
  try {
    switch (req.method) {
      case 'ai': {
        const prompt = String(req.args[0] ?? '').slice(0, 4000);
        const images = dataUrls((req.args[1] as { images?: unknown } | undefined)?.images);
        return { ok: true, value: (await runAction(prompt, ctx, images)).text };
      }
      // A photo from the camera or the library, as a data URL the app can show and keep.
      case 'photo': {
        const source = (req.args[0] as { source?: string } | undefined)?.source === 'library' ? 'library' : 'camera';
        const p = await pickPhoto(source);
        return { ok: true, value: p ? `data:${p.mimeType};base64,${p.data}` : null };
      }
      // A picture drawn by Gemini in the cloud; `reference` images keep a character the same.
      case 'image': {
        const prompt = String(req.args[0] ?? '').slice(0, 2000);
        const refs = dataUrls((req.args[1] as { reference?: unknown } | undefined)?.reference);
        const pic = await drawPicture(prompt, ctx, refs);
        return { ok: true, value: `data:${pic.mimeType};base64,${pic.data}` };
      }
      // Voice: the sandboxed app can't reach the microphone or speech engine itself, so the host
      // runs speech-to-text and text-to-speech on its behalf (on-device where possible).
      case 'listen':
        return { ok: true, value: await listen({ offline: local(ctx) }).done };
      case 'speak':
        await speak(String(req.args[0] ?? '').slice(0, 2000));
        return { ok: true, value: null };
      case 'stopSpeaking':
        stopSpeaking();
        return { ok: true, value: null };
      case 'converse': {
        // One spoken turn: Gemini Nano replies in character and the reply is spoken while it streams.
        const persona = String(req.args[0] ?? '').slice(0, 1000);
        const history = (Array.isArray(req.args[1]) ? req.args[1] : [])
          .filter((t): t is Turn => !!t && typeof t === 'object' && typeof (t as Turn).text === 'string')
          .map((t) => ({ role: t.role === 'assistant' ? ('assistant' as const) : ('user' as const), text: t.text.slice(0, 2000) }))
          .slice(-12);
        if (!history.length || history[history.length - 1].role !== 'user') {
          return { ok: false, error: 'converse() needs a history that ends with the user turn.' };
        }
        const speakIt = req.args[2] !== false;
        return { ok: true, value: (await voiceReply(history, { persona, ctx, speak: speakIt })).text };
      }
      case 'store.get':
        return { ok: true, value: await kvGet(appId, String(req.args[0])) };
      case 'store.set':
        await kvSet(appId, String(req.args[0]), req.args[1] ?? null);
        return { ok: true, value: null };
      case 'alive':
        return { ok: true, value: null };
      // The app hit an error: noted, and repaired in the background (see customJobs).
      case 'error':
        reportRuntimeError(appId, String(req.args[0] ?? 'Error').slice(0, 500), ctx);
        return { ok: true, value: null };
      default:
        return { ok: false, error: 'Unknown method' };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Injected before the app's own scripts. `post` is the transport (differs per platform),
 * and the host replies by calling window.__vmReply(id, ok, valueOrError).
 */
export const bridgeScript = (post: string) => `
(function(){
  var seq = 0, pending = {};
  function call(method, args){
    return new Promise(function(resolve, reject){
      var id = ++seq; pending[id] = [resolve, reject];
      ${post}(JSON.stringify({__vm:true, id:id, method:method, args:args}));
    });
  }
  window.__vmReply = function(id, ok, v){
    var p = pending[id]; if(!p) return; delete pending[id];
    ok ? p[0](v) : p[1](new Error(v));
  };
  // Errors reach the host, so an app that breaks is repaired instead of silently doing nothing.
  // Each different error once, and few in all: a game that throws every frame must not flood the host.
  var reported = {}, reportCount = 0;
  function report(msg){
    msg = String(msg).slice(0, 500);
    if (reported[msg] || reportCount >= 12) return;
    reported[msg] = true; reportCount++;
    try { ${post}(JSON.stringify({__vm:true, id:0, method:'error', args:[msg]})); } catch (e) {}
  }
  window.addEventListener('error', function(e){ report((e.message || 'Error') + (e.lineno ? ' (line ' + e.lineno + ')' : '')); });
  // Growth watch: an endless game that keeps adding rows, sprites or listeners without removing them
  // grows until the phone kills it (and can take von mini down with it). Catch it early and say
  // exactly what's wrong, so the self-repair fixes it while it's still running.
  var grewNodes = false, grewHeap = false;
  setInterval(function(){
    try {
      var nodes = document.getElementsByTagName('*').length;
      if (!grewNodes && nodes > 15000) {
        grewNodes = true;
        report('The app keeps growing: ' + nodes + ' page elements and rising. It adds elements (rows, sprites, particles, list items) without removing the ones it no longer needs; remove or reuse them, and keep lists bounded.');
      }
      var mem = performance && performance.memory;
      if (!grewHeap && mem && mem.usedJSHeapSize > 250 * 1024 * 1024) {
        grewHeap = true;
        report('The app keeps growing: ' + Math.round(mem.usedJSHeapSize / 1048576) + ' MB of memory and rising. Something is kept forever (arrays of rows or entities, canvases, timers or listeners added every frame); drop what is far off screen and keep everything bounded.');
      }
    } catch (e) {}
  }, 5000);
  // Emoji drawn on a canvas take the alpha of the current fillStyle, so a player emoji drawn
  // after a see-through cloud or shadow came out faded. Draw emoji with an opaque fill; the
  // game's own globalAlpha (a blink while invincible) still applies.
  try {
    var EMOJI = /\\p{Extended_Pictographic}/u;
    var proto = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (proto && !proto.__vmEmoji) {
      var fillText = proto.fillText;
      proto.fillText = function(text) {
        if (typeof text !== 'string' || !EMOJI.test(text)) return fillText.apply(this, arguments);
        var style = this.fillStyle;
        this.fillStyle = '#000';
        try { return fillText.apply(this, arguments); } finally { this.fillStyle = style; }
      };
      proto.__vmEmoji = true;
    }
  } catch (e) {}
  // A heartbeat, so the host can tell a frozen app (an endless loop) from a quiet one.
  setInterval(function(){ try { ${post}(JSON.stringify({__vm:true, id:0, method:'alive', args:[]})); } catch (e) {} }, 1000);
  window.addEventListener('unhandledrejection', function(e){ var r = e.reason; report('Unhandled promise: ' + ((r && r.message) || r)); });
  // Storage the sandbox blocks, made to work: localStorage is kept through vonmini.store (seeded by
  // the host before the app starts), sessionStorage lives for the visit.
  function makeStorage(data, persist){
    return {
      getItem: function(k){ k = String(k); return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function(k, v){ data[String(k)] = String(v); persist(); },
      removeItem: function(k){ delete data[String(k)]; persist(); },
      clear: function(){ for (var k in data) delete data[k]; persist(); },
      key: function(i){ return Object.keys(data)[i] || null; },
      get length(){ return Object.keys(data).length; }
    };
  }
  var pendingSets = {}, setTimer = null;
  function clone(v){ try { return v === undefined ? null : JSON.parse(JSON.stringify(v)); } catch (e) { return null; } }
  function flushSets(){
    setTimer = null;
    var batch = pendingSets; pendingSets = {};
    for (var key in batch) call('store.set', [key, batch[key]]).catch(function(){});
  }
  // Nothing saved is lost when the app is closed or hidden mid-way.
  window.addEventListener('pagehide', function(){ if (setTimer) { clearTimeout(setTimer); flushSets(); } });
  document.addEventListener('visibilitychange', function(){ if (document.hidden && setTimer) { clearTimeout(setTimer); flushSets(); } });
  var lsData = {}, seed = window.__vmSeed || {}, saveTimer;
  for (var sk in seed) lsData[sk] = String(seed[sk]);
  var ls = makeStorage(lsData, function(){ clearTimeout(saveTimer); saveTimer = setTimeout(function(){ call('store.set', ['__ls', lsData]).catch(function(){}); }, 150); });
  try { Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); } catch (e) {}
  try { Object.defineProperty(window, 'sessionStorage', { value: makeStorage({}, function(){}), configurable: true }); } catch (e) {}
  // Dialogs the sandbox blocks: alert shows a themed toast, confirm says yes, prompt gives its default.
  function toast(t){
    var d = document.createElement('div'); d.textContent = t;
    d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:24px;z-index:2147483647;padding:12px 16px;border:3px solid var(--vm-border);border-radius:12px;background:var(--vm-surface);color:var(--vm-text);box-shadow:var(--vm-shadow);font-weight:700';
    (document.body || document.documentElement).appendChild(d); setTimeout(function(){ d.remove(); }, 2600);
  }
  window.alert = function(m){ toast(String(m)); };
  window.confirm = function(){ return true; };
  window.prompt = function(m, d){ return d == null ? '' : String(d); };
  window.vonmini = {
    ai: function(prompt, opts){ return call('ai', [prompt, opts && opts.images ? { images: opts.images } : undefined]); },
    photo: function(opts){ return call('photo', [opts || {}]); },
    image: function(prompt, opts){ return call('image', [String(prompt), opts && opts.reference ? { reference: opts.reference } : {}]); },
    listen: function(){ return call('listen', []); },
    speak: function(text){ return call('speak', [String(text)]); },
    stopSpeaking: function(){ return call('stopSpeaking', []); },
    converse: function(persona, history, speakIt){ return call('converse', [persona, history, speakIt !== false]); },
    // Saves are merged per key and sent at most every 400 ms: a game that saves every frame must
    // not flood the host (that queued up writes until the phone ran out of memory).
    store: {
      get: function(k){
        k = String(k);
        if (Object.prototype.hasOwnProperty.call(pendingSets, k)) return Promise.resolve(clone(pendingSets[k]));
        return call('store.get', [k]);
      },
      set: function(k, v){
        pendingSets[String(k)] = clone(v);
        if (!setTimer) setTimer = setTimeout(flushSets, 400);
        return Promise.resolve(null);
      }
    }
  };
})();`;

/** Blocks network access from generated HTML (defense in depth on top of the prompt rules). */
export const CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; base-uri 'none'";

/**
 * Runs before anything else on the page. The CSP above blocks requests, but not WebRTC (peer
 * connections reach any server) or embedded frames (a blank frame has a fresh copy of every
 * browser API). Apps never need either, and apps from Explore are written by strangers.
 */
const GUARD_JS = [
  '(function(){',
  'var w=window,P=Document.prototype,bad=/^(iframe|frame|frameset|object|embed|portal)$/i;',
  "['RTCPeerConnection','webkitRTCPeerConnection','RTCDataChannel','RTCIceCandidate','RTCSessionDescription','RTCRtpSender','RTCRtpReceiver'].forEach(function(n){try{Object.defineProperty(w,n,{value:undefined,writable:false,configurable:false})}catch(e){}});",
  'var ce=P.createElement,cens=P.createElementNS;',
  "function lock(name,fn){try{Object.defineProperty(P,name,{value:fn,writable:false,configurable:false})}catch(e){}}",
  "lock('createElement',function(t,o){return ce.call(this,bad.test(String(t))?'div':t,o)});",
  "lock('createElementNS',function(n,t,o){return cens.call(this,n,bad.test(String(t))?'div':t,o)});",
  "try{new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType!==1)return;if(bad.test(n.tagName))n.remove();else n.querySelectorAll('iframe,frame,frameset,object,embed,portal').forEach(function(x){x.remove()})})})}).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}",
  '})();',
].join('');

/** The theme an HTML app is drawn with: the app's own colours, in its current light/dark mode. */
export type HtmlTheme = Pick<Theme, 'scheme' | 'bg' | 'surface' | 'surfaceAlt' | 'text' | 'muted' | 'subtle' | 'border' | 'danger' | 'success' | 'accent' | 'accentSoft' | 'onAccent'>;

/**
 * von mini's design system as plain CSS, injected into every app written in HTML so it looks
 * like the rest of the product: newsprint page, ink outlines, hard comic shadows, caption-yellow
 * inputs, the comic display font for headings and buttons, and the app's own accent. The model
 * is told to use these classes and variables and never its own colours or fonts.
 */
export function baseCss(t: HtmlTheme) {
  return `
@font-face{font-family:"VM Comic";src:url(data:font/ttf;base64,${COMIC_FONT_TTF_BASE64}) format("truetype");font-display:block}
:root{--vm-bg:${t.bg};--vm-surface:${t.surface};--vm-surface-alt:${t.surfaceAlt};--vm-text:${t.text};--vm-muted:${t.muted};--vm-subtle:${t.subtle};--vm-border:${t.border};--vm-danger:${t.danger};--vm-success:${t.success};--vm-accent:${t.accent};--vm-accent-soft:${t.accentSoft};--vm-on-accent:${t.onAccent};--vm-stroke:3px;--vm-shadow:4px 4px 0 ${t.border};--vm-shadow-sm:3px 3px 0 ${t.border};--vm-radius:14px;--vm-display:"VM Comic",Impact,"Arial Black",sans-serif;--vm-font:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color-scheme:${t.scheme}}
*{box-sizing:border-box}
/* Keep the hidden attribute working: the button and layout rules here (and an app's own display rules) would otherwise show hidden overlays and buttons. An inline display set by the app's script still wins. */
[hidden]:not([style*="display"]){display:none !important}
:root{color-scheme:${t.scheme === 'dark' ? 'dark' : 'light'}}
html{overflow-x:hidden;-webkit-text-size-adjust:100%;text-size-adjust:100%}
html,body{margin:0;min-height:100%;background:var(--vm-bg);color:var(--vm-text);font:16px/1.5 var(--vm-font);-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
body{padding:10px 10px 32px !important;max-width:720px;margin:0 auto;overflow-wrap:anywhere}
h1,.vm-title{font-family:var(--vm-display);font-weight:400;font-size:30px;line-height:1.1;letter-spacing:.03em;margin:0 0 4px}
h2,.vm-headline{font-family:var(--vm-display);font-weight:400;font-size:22px;line-height:1.15;letter-spacing:.03em;margin:0}
h3{font-size:17px;font-weight:700;margin:0}
p{margin:0}
.vm-muted{color:var(--vm-muted);font-size:14px}
.vm-overline{font-family:var(--vm-display);font-size:16px;letter-spacing:.06em;text-transform:uppercase;color:var(--vm-accent)}
.vm-stack{display:flex;flex-direction:column;gap:16px}
.vm-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vm-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}
.vm-card{background:var(--vm-surface);border:var(--vm-stroke) solid var(--vm-border);border-radius:var(--vm-radius);padding:14px;box-shadow:var(--vm-shadow)}
/* Use the width: a card inside a card goes flat, and the app's own wrappers add no side space. */
.vm-card .vm-card,.vm-hero .vm-card,.vm-card .vm-hero{border:0;box-shadow:none;padding:0;background:transparent}
.vm-card .vm-result,.vm-card .vm-list>li{box-shadow:none}
main,.container,.wrapper,.app,#app,#root,.page,.content{max-width:none !important;padding-left:0 !important;padding-right:0 !important;margin-left:0 !important;margin-right:0 !important}
.vm-hero{background:var(--vm-accent-soft);border:var(--vm-stroke) solid var(--vm-border);border-radius:18px;padding:14px;box-shadow:var(--vm-shadow)}
.vm-stat{font-family:var(--vm-display);font-size:44px;line-height:1;letter-spacing:.02em}
.vm-label{display:block;font-size:15px;font-weight:700;margin-bottom:8px}
.vm-input,input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select{width:100%;font:inherit;color:var(--vm-text);background:var(--vm-surface-alt);border:var(--vm-stroke) solid var(--vm-border);border-radius:10px;padding:12px;outline:none}
.vm-input:focus,input:focus,textarea:focus,select:focus{box-shadow:var(--vm-shadow-sm)}
input[type=checkbox],input[type=radio]{width:22px;height:22px;accent-color:var(--vm-accent)}
input[type=range]{width:100%;accent-color:var(--vm-accent)}
textarea{min-height:110px;resize:vertical}
.vm-btn,button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 20px;border:var(--vm-stroke) solid var(--vm-border);border-radius:12px;font:400 20px/1 var(--vm-display);letter-spacing:.05em;background:var(--vm-accent);color:var(--vm-on-accent);box-shadow:var(--vm-shadow);cursor:pointer;transition:transform .08s,box-shadow .08s,opacity .15s;touch-action:manipulation;text-align:center;overflow-wrap:normal;word-break:normal;hyphens:none}
.vm-btn:active,button:active{transform:translate(3px,3px);box-shadow:1px 1px 0 var(--vm-border)}
.vm-btn:disabled,button:disabled{opacity:.45;cursor:default}
.vm-btn-secondary{background:var(--vm-surface);color:var(--vm-text)}
.vm-btn-block{width:100%}
.vm-btn-small{min-height:38px;padding:0 12px;font:700 14px/1 var(--vm-font);letter-spacing:0;border-radius:10px;box-shadow:var(--vm-shadow-sm);white-space:nowrap}
.vm-btn-ghost{background:transparent;color:var(--vm-text);box-shadow:none;border-color:transparent}
.vm-tabs{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none}
.vm-tabs::-webkit-scrollbar{display:none}
.vm-tabs>button{flex:0 0 auto}
.vm-chip{display:inline-flex;align-items:center;gap:4px;min-height:40px;padding:6px 14px;border-radius:999px;border:var(--vm-stroke) solid var(--vm-border);background:var(--vm-surface);color:var(--vm-text);font:700 14px/1 var(--vm-font);letter-spacing:0;box-shadow:var(--vm-shadow-sm);cursor:pointer;white-space:nowrap}
.vm-chip[aria-pressed=true],.vm-chip[aria-selected=true],.vm-chip.is-active{background:var(--vm-accent);color:var(--vm-on-accent)}
.vm-result{background:var(--vm-surface-alt);border:var(--vm-stroke) solid var(--vm-border);border-radius:12px;padding:14px;white-space:pre-wrap}
.vm-badge{display:inline-flex;gap:4px;align-items:center;font-size:12px;font-weight:700;color:var(--vm-text);border:2px solid var(--vm-border);border-radius:999px;padding:2px 10px;background:var(--vm-surface)}
.vm-empty{text-align:center;color:var(--vm-muted);border:var(--vm-stroke) dashed var(--vm-border);border-radius:var(--vm-radius);padding:20px}
.vm-list{display:flex;flex-direction:column;gap:10px;margin:0;padding:0;list-style:none}
.vm-list>li{background:var(--vm-surface);border:var(--vm-stroke) solid var(--vm-border);border-radius:12px;padding:12px;box-shadow:var(--vm-shadow-sm)}
.vm-spinner{width:20px;height:20px;border-radius:50%;border:3px solid var(--vm-accent-soft);border-top-color:var(--vm-accent);animation:vm-spin .8s linear infinite}
body{width:100%;padding-bottom:calc(32px + env(safe-area-inset-bottom))}
img,video,canvas,svg,iframe{max-width:100%}
img,video{height:auto}
canvas{display:block;touch-action:none}
table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse}
pre,code{white-space:pre-wrap;overflow-wrap:anywhere}
@keyframes vm-spin{to{transform:rotate(360deg)}}`;
}

/**
 * For an app of its own design: no look at all, only what keeps any page working inside von mini
 * (the hidden attribute, no sideways scroll, canvases that take touch). The theme's colours stay
 * available as variables (von mini's own toast uses them), and <html data-scheme> says light or
 * dark, so the app can follow the phone's mode with its own palette.
 */
export function minimalCss(t: HtmlTheme) {
  return `
:root{--vm-bg:${t.bg};--vm-surface:${t.surface};--vm-text:${t.text};--vm-border:${t.border};--vm-accent:${t.accent};--vm-shadow:0 6px 24px rgba(0,0,0,.25)}
*,*::before,*::after{box-sizing:border-box}
[hidden]:not([style*="display"]){display:none !important}
html{overflow-x:hidden;-webkit-text-size-adjust:100%;text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
html,body{margin:0;min-height:100%}
button{touch-action:manipulation}
img,video,canvas,svg{max-width:100%}
canvas{touch-action:none}`;
}

export function wrapHtml(
  html: string,
  script: string,
  theme: HtmlTheme,
  seed: Record<string, unknown> = {},
  /** 'own' for an app that designs its own look; von mini's theme otherwise (older apps). */
  design: AppDesign = 'vonmini',
): string {
  // What the app saved in localStorage last time, in place before its own scripts run.
  // The app's own <html> tag merges into this element, keeping the attribute set here.
  const schemeJs = `document.documentElement.setAttribute('data-scheme','${theme.scheme === 'dark' ? 'dark' : 'light'}');`;
  const seedJs = `window.__vmSeed=${JSON.stringify(seed).replace(/</g, '\\u003c')};`;
  // Says which mode the page is drawn in, so the browser never darkens a light colour the app
  // chose (or lightens a dark one), and its own controls match.
  const head = `<meta http-equiv="Content-Security-Policy" content="${CSP}"><script>${GUARD_JS}</script><meta name="color-scheme" content="${theme.scheme === 'dark' ? 'dark' : 'light'}"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"><style>${design === 'own' ? minimalCss(theme) : baseCss(theme)}</style><script>${schemeJs}${seedJs}${script}</script>`;
  // The policy and the guard go first in the document, before anything of the app's: a script
  // placed ahead of its own <head> would otherwise run before them. The parser files them into
  // <head>, and the app's own <html>/<head> tags merge into the same elements.
  return `<!doctype html>${head}${html.replace(/<!doctype[^>]*>/i, '')}`;
}
