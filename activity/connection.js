// The connection to the game server. Inside Discord it logs in through the Embedded App SDK; outside Discord
// it only works when the server runs in dev mode (BlackjackServer.main), where you pick a name and get 1000
// fake bananas. It keeps reconnecting until told the table is closed.

import { settings } from './settings.js';

const params = new URLSearchParams(location.search);
const url = (path) => new URL(path, location.href);

let ws = null;
let joinInfo = null; // { token, instanceId, guildId }
let closed = false;
let reconnectDelay = 1000;

// `on` answers what the connection hears: message(msg), offline(), closed(reason), compact(isCompact).
export async function connect(on) {
  try {
    const cfg = await (await fetch(url('api/config'))).json();
    if (params.has('frame_id')) joinInfo = await discordLogin(cfg, on);
    else if (cfg.devMode) joinInfo = await devLogin();
    else return close(on, 'opened outside Discord');
    open(on);
  } catch (e) {
    close(on, e);
  }
}

export function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

export function close(on, reason) {
  closed = true;
  on.closed(reason);
}

function open(on) {
  const wsUrl = url('ws');
  wsUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(wsUrl);
  ws.onopen = () => {
    reconnectDelay = 1000;
    send({ type: 'join', ...joinInfo });
  };
  ws.onmessage = (e) => on.message(JSON.parse(e.data));
  ws.onclose = () => {
    if (closed) return;
    on.offline();
    setTimeout(() => open(on), reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 10000);
  };
}

async function discordLogin(cfg, on) {
  const { DiscordSDK, Common } = await import('@discord/embedded-app-sdk');
  const sdk = new DiscordSDK(cfg.clientId);
  await sdk.ready();

  const { code } = await sdk.commands.authorize({
    client_id: cfg.clientId,
    response_type: 'code',
    state: '',
    prompt: 'none',
    scope: ['identify'],
  });
  const res = await fetch(url('api/token'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'login failed');
  await sdk.commands.authenticate({ access_token: body.access_token });

  if (!sdk.guildId) throw new Error('not in a server channel, where the bananas live');
  followDiscord(sdk, Common, on);
  return { token: body.session, instanceId: sdk.instanceId, guildId: sdk.guildId };
}

// A hot device drops the shake and particles; picture-in-picture and grid show only my hand and balance.
export function followDiscord(sdk, { ThermalStateTypeObject: heat, LayoutModeTypeObject: layout }, on) {
  sdk.subscribe('THERMAL_STATE_UPDATE', ({ thermal_state }) => {
    settings.overheated = thermal_state === heat.SERIOUS || thermal_state === heat.CRITICAL;
  }).catch(console.warn);
  sdk.subscribe('ACTIVITY_LAYOUT_MODE_UPDATE', ({ layout_mode }) => {
    on.compact(layout_mode === layout.PIP || layout_mode === layout.GRID);
  }).catch(console.warn);
}

async function devLogin() {
  const name = params.get('name') || 'Player';
  const res = await fetch(url('api/dev-login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const body = await res.json();
  return { token: body.session, instanceId: params.get('table') || 'dev-table', guildId: 'dev-guild' };
}
