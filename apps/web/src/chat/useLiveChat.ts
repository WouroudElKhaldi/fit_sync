import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_URL, TOKEN_KEY } from '../lib/api';
import type { ChatMessage } from './types';

interface Handlers {
  onMessage: (message: ChatMessage) => void;
  /** Something around the chats changed: a request, an invitation, somebody came online. */
  onChange: () => void;
}

/** One live connection for the whole page. It tells you what arrives; sending goes through the API. */
export function useLiveChat(handlers: Handlers) {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const socket = io(API_URL, { auth: (send) => send({ token: localStorage.getItem(TOKEN_KEY) }) });
    socket.on('receive_message', (message: ChatMessage) => latest.current.onMessage(message));
    socket.on('new_notification', () => latest.current.onChange());
    socket.on('user_status_change', () => latest.current.onChange());
    // After the connection was lost, whatever happened meanwhile has to be read again.
    socket.io.on('reconnect', () => latest.current.onChange());
    return () => {
      socket.close();
    };
  }, []);
}
