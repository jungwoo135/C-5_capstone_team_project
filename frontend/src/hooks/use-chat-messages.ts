import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { ApiError } from '../services/api';
import { CHAT_BATCH_SIZE, getChatMessages, markChatRead, type ChatMessage, type ChatRoom } from '../services/chat-service';

const POLL_INTERVAL_MS = 3000;

function mergeMessages(current: ChatMessage[] | undefined, incoming: ChatMessage[]) {
  if (current && incoming.length === 0) return current;
  const byId = new Map(current?.map((message) => [message.messageId, message]));
  for (const message of incoming) byId.set(message.messageId, message);
  return [...byId.values()].sort((a, b) => b.messageId - a.messageId);
}

export function useChatMessages(roomId: number) {
  const focused = useIsFocused();
  const [room, setRoom] = useState<ChatRoom>();
  const [messages, setMessages] = useState<ChatMessage[]>();
  const [error, setError] = useState<ApiError>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!focused || !Number.isSafeInteger(roomId) || roomId <= 0) return;
    let active = true;
    let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    let inFlight = false;
    let stopped = false;
    let needsRead = true;
    let cursor: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (!active || !foreground || inFlight || stopped) return;
      inFlight = true;
      let delay = POLL_INTERVAL_MS;
      try {
        const page = await getChatMessages(roomId, cursor);
        if (!active) return;
        if (cursor !== undefined && page.messages.length === CHAT_BATCH_SIZE) delay = 0;
        cursor = page.lastMessageId;
        setRoom(page.room);
        setMessages((current) => mergeMessages(current, page.messages));
        setError(undefined);
        needsRead ||= page.messages.some((message) => !message.mine);
        if (foreground && needsRead) {
          try {
            await markChatRead(roomId);
            needsRead = false;
          } catch {
            // Retry the read receipt on the next poll.
          }
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
          stopped = true;
          setRoom(undefined);
          setMessages(undefined);
        }
        setError(error instanceof ApiError ? error : new ApiError('메시지를 불러오지 못했어요.'));
      } finally {
        inFlight = false;
        if (active && foreground && !stopped) timer = setTimeout(poll, delay);
      }
    };

    const subscription = AppState.addEventListener('change', (state) => {
      foreground = state === 'active';
      clearTimeout(timer);
      if (foreground) void poll();
    });
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [attempt, focused, roomId]);

  return {
    room, messages, error,
    append(message: ChatMessage) {
      // Keep the GET cursor independent of our own outgoing messages.
      setMessages((current) => current ? mergeMessages(current, [message]) : current);
    },
    retry() {
      setError(undefined);
      setAttempt((current) => current + 1);
    },
  };
}
