'use client';

import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL, freshAccessToken } from './api';

let socket: Socket | null = null;
let lastServerKick = 0;

/** One shared Socket.IO connection to the API's /realtime namespace (push-only events). */
export function getSocket(): Socket {
  if (!socket) {
    const s = io(`${new URL(API_URL).origin}/realtime`, {
      // Access tokens live 15 minutes: every (re)connect asks for a fresh one first,
      // otherwise the server would reject the reconnect after a network blip.
      auth: (cb) => {
        void freshAccessToken().then((token) => cb({ token }));
      },
      transports: ['websocket'],
      reconnectionDelayMax: 5000,
    });
    // The server disconnects sockets whose token it rejects; Socket.IO does not retry those
    // by itself. Refresh and reconnect — at most every 10 s so a real problem cannot loop.
    s.on('disconnect', (reason) => {
      if (reason !== 'io server disconnect') return;
      const wait = Math.max(0, 10_000 - (Date.now() - lastServerKick));
      lastServerKick = Date.now() + wait;
      setTimeout(() => {
        if (socket === s) s.connect();
      }, wait);
    });
    socket = s;
  }
  return socket;
}

export function closeSocket() {
  socket?.close();
  socket = null;
}

/** Subscribe to a realtime event for the lifetime of a component. */
export function useRealtime<T = unknown>(event: string, handler: (payload: T) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = getSocket();
    const fn = (p: T) => ref.current(p);
    s.on(event, fn);
    return () => {
      s.off(event, fn);
    };
  }, [event]);
}
