import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_URL, getToken } from '../lib/api';
import type { ChatMessage } from '../lib/types';

/** Connected while the screen is open. Anything missed while the phone slept is read again. */
export function useLiveChat(onMessage: (message: ChatMessage) => void, onReconnect: () => void) {
  const latest = useRef({ onMessage, onReconnect });
  useEffect(() => {
    latest.current = { onMessage, onReconnect };
  });
  useFocusEffect(
    useCallback(() => {
      const socket = io(API_URL, { transports: ['websocket'], auth: (send) => send({ token: getToken() }) });
      socket.on('receive_message', (message: ChatMessage) => latest.current.onMessage(message));
      socket.io.on('reconnect', () => latest.current.onReconnect());
      return () => {
        socket.close();
      };
    }, []),
  );
}
