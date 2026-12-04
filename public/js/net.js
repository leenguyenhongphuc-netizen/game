// Lớp mạng: mỗi phòng là một kênh. Có hai cách chạy:
//  - supabase: Supabase Realtime (broadcast + presence) cho người chơi trên internet.
//  - local: BroadcastChannel, cho hai cửa sổ trên cùng trình duyệt (test, chơi offline).
// Cả hai cùng một giao diện: send(msg), onMessage(fn), onPresence(fn), leave().

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const HEARTBEAT_MS = 500;
const STALE_MS = 1800;

export function transportKind() {
  const q = new URLSearchParams(location.search).get('transport');
  return q === 'local' ? 'local' : 'supabase';
}

export async function openRoom({ code, id, name, isHost, kind = transportKind() }) {
  const messageHandlers = new Set();
  const presenceHandlers = new Set();
  let closed = false;

  if (kind === 'local') return openLocal();
  return openSupabase();

  // ---- Supabase Realtime ------------------------------------------------------
  async function openSupabase() {
    const { createClient } = await import('/vendor/supabase.esm.js');
    const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 60 } },
    });
    const channel = client.channel(`lxbb-${code}`, {
      config: { broadcast: { self: false }, presence: { key: id } },
    });
    channel.on('broadcast', { event: 'm' }, ({ payload }) => {
      for (const h of messageHandlers) h(payload);
    });
    channel.on('presence', { event: 'sync' }, () => emitPresence());

    function emitPresence() {
      const state = channel.presenceState();
      const seen = new Map();
      for (const list of Object.values(state)) {
        for (const p of list) seen.set(p.id, { id: p.id, name: p.name, isHost: !!p.isHost });
      }
      const list = [...seen.values()];
      for (const h of presenceHandlers) h(list);
    }

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Hết thời gian kết nối máy chủ')), 10000);
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer);
          await channel.track({ id, name, isHost });
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer);
          reject(new Error('Không kết nối được tới máy chủ'));
        }
      });
    });

    return {
      kind: 'supabase',
      send(msg) {
        if (closed) return;
        channel.send({ type: 'broadcast', event: 'm', payload: { from: id, ...msg } });
      },
      onMessage(fn) {
        messageHandlers.add(fn);
      },
      onPresence(fn) {
        presenceHandlers.add(fn);
      },
      async leave() {
        if (closed) return;
        closed = true;
        try {
          await channel.untrack();
        } catch {
          // bỏ qua: kênh có thể đã đóng
        }
        await client.removeChannel(channel);
      },
    };
  }

  // ---- BroadcastChannel (cục bộ) ----------------------------------------------
  function openLocal() {
    const bc = new BroadcastChannel(`lxbb-local-${code}`);
    const peers = new Map(); // id -> { id, name, isHost, seen }
    const me = { id, name, isHost };

    const emit = () => {
      const now = Date.now();
      for (const [pid, p] of peers) if (now - p.seen > STALE_MS) peers.delete(pid);
      const list = [{ ...me }, ...[...peers.values()].map(({ id: pid, name: n, isHost: h }) => ({ id: pid, name: n, isHost: h }))];
      for (const h of presenceHandlers) h(list);
    };

    bc.onmessage = ({ data }) => {
      if (!data || data.from === id) return;
      if (data.type === 'presence') {
        const had = peers.has(data.from);
        peers.set(data.from, { id: data.from, name: data.name, isHost: data.isHost, seen: Date.now() });
        if (!had) emit();
      } else if (data.type === 'bye') {
        if (peers.delete(data.from)) emit();
      } else if (data.type === 'm') {
        for (const h of messageHandlers) h(data.payload);
      }
    };

    const beat = setInterval(() => {
      bc.postMessage({ type: 'presence', from: id, name, isHost });
      emit();
    }, HEARTBEAT_MS);
    bc.postMessage({ type: 'presence', from: id, name, isHost });

    return Promise.resolve({
      kind: 'local',
      send(msg) {
        if (closed) return;
        bc.postMessage({ type: 'm', from: id, payload: { from: id, ...msg } });
      },
      onMessage(fn) {
        messageHandlers.add(fn);
      },
      onPresence(fn) {
        presenceHandlers.add(fn);
      },
      async leave() {
        if (closed) return;
        closed = true;
        clearInterval(beat);
        bc.postMessage({ type: 'bye', from: id });
        bc.close();
      },
    });
  }
}

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function newRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 4; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}
