// Banana Blackjack: Discord Activity client.
// Inside Discord it logs in through the Embedded App SDK; outside Discord it only works when the
// server runs in dev mode (BlackjackServer.main), where you pick a name and get 1000 fake bananas.

const params = new URLSearchParams(location.search);
const inDiscord = params.has('frame_id');
const SUITS = { S: '♠', H: '♥', D: '♦', C: '♣' };
const CHIPS = [1, 5, 25, 100, 500];
const PHASE_TEXT = { BETTING: 'Place your bets', PLAYING: 'Players act', DEALER: "Dealer's turn", ROUND_OVER: 'Hand over' };

const $ = (sel) => document.querySelector(sel);
const url = (path) => new URL(path, location.href);

let ws = null;
let me = null;               // { userId, name, balance }
let state = null;            // latest table state from the server
let joinInfo = null;         // { token, instanceId, guildId }
let clockOffset = 0;         // server clock minus local clock
let fatal = false;
let reconnectDelay = 1000;
const seenCards = new Set(); // cards already on screen, so only new ones animate in

// ------------------------------------------------------------------ startup

boot();

async function boot() {
  try {
    const cfg = await (await fetch(url('api/config'))).json();
    if (inDiscord) joinInfo = await discordLogin(cfg);
    else if (cfg.devMode) joinInfo = await devLogin();
    else return showFatal('Open Banana Blackjack from the Activities menu in a Discord voice channel.');
    connect();
  } catch (e) {
    console.error(e);
    showFatal('Could not start: ' + (e?.message || e));
  }
}

async function discordLogin(cfg) {
  setOverlay('Connecting to Discord…');
  const { DiscordSDK } = await import('@discord/embedded-app-sdk');
  const sdk = new DiscordSDK(cfg.clientId);
  await sdk.ready();

  setOverlay('Logging in…');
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

  if (!sdk.guildId) throw new Error('Blackjack only works in a server voice channel, where your bananas live.');
  return { token: body.session, instanceId: sdk.instanceId, guildId: sdk.guildId };
}

async function devLogin() {
  const name = params.get('name') || prompt('Dev mode: pick a player name', 'Player') || 'Player';
  const res = await fetch(url('api/dev-login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const body = await res.json();
  return { token: body.session, instanceId: params.get('table') || 'dev-table', guildId: 'dev-guild' };
}

function connect() {
  setOverlay('Pulling up a chair…');
  const wsUrl = url('ws');
  wsUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(wsUrl);
  ws.onopen = () => {
    reconnectDelay = 1000;
    send({ type: 'join', ...joinInfo });
  };
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => {
    if (fatal) return;
    setOverlay('Lost connection, reconnecting…');
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 10000);
  };
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function handle(msg) {
  switch (msg.type) {
    case 'welcome':
      me = { userId: msg.userId, name: msg.name, balance: msg.balance };
      hideOverlay();
      break;
    case 'state':
      clockOffset = msg.now - Date.now();
      if (state && state.round !== msg.round) seenCards.clear();
      state = msg;
      render();
      break;
    case 'error':
      toast(msg.message);
      break;
    case 'fatal':
      fatal = true;
      showFatal(msg.message);
      break;
  }
}

// ------------------------------------------------------------------ input

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  const { action, seat, amount } = btn.dataset;
  if (action === 'sit') send({ type: 'sit', seat: Number(seat) });
  else if (action === 'bet') send({ type: 'bet', amount: Number(amount) });
  else send({ type: action });
});

document.addEventListener('keydown', (e) => {
  if (!isMyTurn()) return;
  const key = e.key.toLowerCase();
  if (key === 'h') send({ type: 'hit' });
  else if (key === 's') send({ type: 'stand' });
  else if (key === 'd') send({ type: 'double' });
  else if (key === 'p') send({ type: 'split' });
});

// ------------------------------------------------------------------ rendering

function mySeatIndex() {
  if (!state || !me) return -1;
  return state.seats.findIndex((s) => s && s.userId === me.userId);
}

function isMyTurn() {
  return state?.phase === 'PLAYING' && state.turn && state.turn.seat === mySeatIndex();
}

function render() {
  const mine = mySeatIndex();
  const seat = mine >= 0 ? state.seats[mine] : null;
  const balance = seat ? seat.balance : me?.balance ?? 0;

  $('#wallet').innerHTML = `<span class="banana">🍌</span> ${fmt(balance)}`;
  renderDealer();
  renderSeats(mine);
  renderControls(seat, balance);
  renderBanner(seat);
  $('#log').innerHTML = state.log.map((l) => `<div>${esc(l)}</div>`).join('');
  tick();
}

function renderDealer() {
  const d = state.dealer;
  const cards = d.cards.map((c, i) => cardHtml(c, `d${i}`)).join('');
  let badge = '';
  if (d.cards.length) {
    const cls = d.bust ? 'bust' : d.blackjack ? 'bj' : '';
    const label = d.bust ? `Bust ${d.total}` : d.blackjack ? 'Blackjack' : d.revealed ? d.total : `${d.total} + ?`;
    badge = `<div class="total ${cls}">${label}</div>`;
  }
  $('#dealer').innerHTML = `
    <div class="dealer-label">Dealer</div>
    <div class="cards">${cards || '<div class="card slot"></div><div class="card slot"></div>'}</div>
    ${badge}`;
}

function renderSeats(mine) {
  const html = state.seats.map((s, i) => {
    if (!s) {
      const canSit = mine < 0;
      return `<div class="seat empty" style="--i:${i}">
        ${canSit ? `<button class="sit" data-action="sit" data-seat="${i}">Sit here</button>` : '<span class="open">Open seat</span>'}
      </div>`;
    }
    const isMe = i === mine;
    const turn = state.turn && state.turn.seat === i;
    const classes = ['seat', isMe && 'me', turn && 'turn', !s.connected && 'away', s.leaving && 'leaving'].filter(Boolean).join(' ');

    const hands = s.hands.map((h, hi) => {
      const active = turn && state.turn.hand === hi;
      const cards = h.cards.map((c, ci) => cardHtml(c, `s${i}h${hi}c${ci}`)).join('');
      let totalCls = h.bust ? 'bust' : h.blackjack ? 'bj' : '';
      let totalLabel = h.bust ? `Bust ${h.total}` : h.blackjack ? 'Blackjack' : (h.soft && !h.done ? `${h.total - 10}/${h.total}` : h.total);
      const result = h.result ? `<div class="result ${h.result.toLowerCase()}">${resultText(h)}</div>` : '';
      return `<div class="hand ${active ? 'active' : ''}">
        <div class="cards">${cards}</div>
        <div class="hand-meta"><span class="total ${totalCls}">${totalLabel}</span><span class="chip-amount">🍌${fmt(h.bet)}${h.doubled ? ' ×2' : ''}</span></div>
        ${result}
      </div>`;
    }).join('');

    const bet = state.phase === 'BETTING' && s.bet > 0
      ? `<div class="pending-bet">${chipStack(s.bet)}<span>🍌${fmt(s.bet)}</span>${s.ready ? '<span class="ready">✔ ready</span>' : ''}</div>`
      : '';

    return `<div class="${classes}" style="--i:${i}">
      ${hands ? `<div class="hands">${hands}</div>` : ''}
      ${bet}
      <div class="player">
        <div class="avatar" style="--h:${hue(s.userId)}">${esc(initial(s.name))}</div>
        <div class="who">
          <div class="name">${esc(s.name)}${isMe ? ' <span class="you">you</span>' : ''}</div>
          <div class="bal">🍌 ${fmt(s.balance)}${!s.connected ? ' · away' : ''}${s.leaving ? ' · leaving' : ''}</div>
        </div>
      </div>
      ${turn ? '<div class="timer"><div class="timer-fill"></div></div>' : ''}
    </div>`;
  }).join('');
  $('#seats').innerHTML = html;
}

function renderControls(seat, balance) {
  const c = $('#controls');
  if (!seat) {
    c.innerHTML = `<div class="hint">Pick an open seat to play. Bets come out of your 🍌 balance.</div>`;
    return;
  }
  const leave = `<button class="ghost" data-action="leave">${seat.leaving ? 'Leaving…' : 'Leave seat'}</button>`;

  if (state.phase === 'BETTING') {
    const room = state.maxBet - seat.bet;
    const chips = CHIPS.map((v) => {
      const disabled = v > balance || v > room;
      return `<button class="chip c${v}" data-action="bet" data-amount="${v}" ${disabled ? 'disabled' : ''}>${v}</button>`;
    }).join('');
    const allIn = Math.min(balance, room);
    c.innerHTML = `
      <div class="chips">${chips}
        <button class="ghost small" data-action="bet" data-amount="${allIn}" ${allIn <= 0 ? 'disabled' : ''}>Max</button>
      </div>
      <div class="actions">
        <button class="ghost" data-action="clearBet" ${seat.bet ? '' : 'disabled'}>Clear</button>
        <button class="primary" data-action="ready" ${seat.bet && !seat.ready ? '' : 'disabled'}>${seat.ready ? 'Waiting for others…' : 'Deal'}</button>
        ${leave}
      </div>`;
    return;
  }

  if (isMyTurn()) {
    const hand = seat.hands[state.turn.hand];
    const canDouble = hand.cards.length === 2 && balance >= hand.bet;
    const canSplit = seat.hands.length === 1 && hand.canSplit && balance >= hand.bet;
    c.innerHTML = `
      <div class="actions big">
        <button class="primary" data-action="hit">Hit <kbd>H</kbd></button>
        <button class="primary" data-action="stand">Stand <kbd>S</kbd></button>
        <button class="secondary" data-action="double" ${canDouble ? '' : 'disabled'}>Double <kbd>D</kbd></button>
        <button class="secondary" data-action="split" ${canSplit ? '' : 'disabled'}>Split <kbd>P</kbd></button>
      </div>`;
    return;
  }

  let hint = '';
  if (state.phase === 'PLAYING' && state.turn) hint = `Waiting for ${esc(state.seats[state.turn.seat]?.name ?? '…')}`;
  else if (state.phase === 'DEALER') hint = 'Dealer is drawing…';
  else if (state.phase === 'ROUND_OVER') hint = 'Next hand starting soon';
  if (state.phase !== 'BETTING' && !seat.hands.length) hint = 'You sit this hand out. Bet on the next one.';
  c.innerHTML = `<div class="hint">${hint}</div><div class="actions">${leave}</div>`;
}

function renderBanner(seat) {
  const b = $('#banner');
  b.className = '';
  b.textContent = '';
  if (state.phase === 'ROUND_OVER' && seat && seat.hands.length) {
    const staked = seat.hands.reduce((a, h) => a + h.bet, 0);
    const paid = seat.hands.reduce((a, h) => a + (h.payout || 0), 0);
    const net = paid - staked;
    b.className = net > 0 ? 'show win' : net < 0 ? 'show lose' : 'show push';
    b.textContent = net > 0 ? `You win ${fmt(net)} 🍌` : net < 0 ? `You lose ${fmt(-net)} 🍌` : 'Push, bet returned';
  } else if (isMyTurn()) {
    b.className = 'show turn';
    b.textContent = 'Your turn';
  }
}

// Countdown text and the turn timer bar update between server messages.
function tick() {
  if (!state) return;
  const left = state.deadline ? Math.max(0, state.deadline - (Date.now() + clockOffset)) : 0;
  const secs = Math.ceil(left / 1000);
  let text = PHASE_TEXT[state.phase] || '';
  if (state.phase === 'BETTING') {
    text = state.deadline ? `Dealing in ${secs}s` : state.seats.some(Boolean) ? 'Place your bets' : 'Grab a seat';
  } else if (state.phase === 'PLAYING' && state.deadline) {
    text += ` · ${secs}s`;
  } else if (state.phase === 'ROUND_OVER' && state.deadline) {
    text = `Next hand in ${secs}s`;
  }
  $('#status').textContent = text;
  const fill = document.querySelector('.timer-fill');
  if (fill && state.deadline) fill.style.width = `${Math.min(100, (left / 30000) * 100)}%`;
}
setInterval(tick, 200);

// ------------------------------------------------------------------ helpers

function cardHtml(c, key) {
  const id = `${key}:${c.hidden ? '?' : c.rank + c.suit}`;
  const fresh = !seenCards.has(id);
  seenCards.add(id);
  const anim = fresh ? ' dealt' : '';
  if (c.hidden) return `<div class="card back${anim}"></div>`;
  const color = c.suit === 'H' || c.suit === 'D' ? 'red' : 'black';
  const s = SUITS[c.suit];
  return `<div class="card ${color}${anim}">
    <span class="corner tl">${c.rank}<br>${s}</span>
    <span class="pip">${s}</span>
    <span class="corner br">${c.rank}<br>${s}</span>
  </div>`;
}

function chipStack(amount) {
  let rest = amount;
  const out = [];
  for (const v of [...CHIPS].reverse()) {
    while (rest >= v && out.length < 6) {
      out.push(`<span class="mini c${v}"></span>`);
      rest -= v;
    }
  }
  return `<span class="stack">${out.join('')}</span>`;
}

function resultText(h) {
  const net = h.payout - h.bet;
  switch (h.result) {
    case 'BLACKJACK': return `Blackjack! +${fmt(net)}`;
    case 'WIN': return `Win +${fmt(net)}`;
    case 'PUSH': return 'Push';
    case 'BUST': return `Bust −${fmt(h.bet)}`;
    default: return `Lose −${fmt(h.bet)}`;
  }
}

function fmt(n) {
  return Number(n).toLocaleString();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function initial(name) {
  return [...(name || '?').trim()][0]?.toUpperCase() || '?';
}

function hue(id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

function setOverlay(text) {
  $('#overlay').classList.remove('hidden');
  $('#overlay-text').textContent = text;
}

function hideOverlay() {
  $('#overlay').classList.add('hidden');
}

function showFatal(text) {
  setOverlay(text);
  $('#overlay').classList.add('fatal');
}
