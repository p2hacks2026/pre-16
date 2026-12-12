export interface StageAdvancedPayload {
  playerName: string;
  stage: number;
  sentAt: number;
  senderId: string;
}

type StageAdvancedListener = (payload: StageAdvancedPayload) => void;

const CHANNEL_NAME = 'stage-progress';
const localSenderId = `stage-progress-${Math.random().toString(36).slice(2)}`;
const listeners = new Set<StageAdvancedListener>();
const channel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel(CHANNEL_NAME)
    : null;

if (!channel) {
  console.warn(
    '[stage-progress] BroadcastChannel is not available in this environment. Stage progress sync is disabled.'
  );
}

channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
  const data = event.data as Partial<StageAdvancedPayload>;
  if (
    typeof data.playerName !== 'string' ||
    typeof data.stage !== 'number' ||
    typeof data.sentAt !== 'number' ||
    typeof data.senderId !== 'string'
  ) {
    console.error('[stage-progress] Invalid payload received:', event.data);
    return;
  }

  if (data.senderId === localSenderId) return;

  const normalized: StageAdvancedPayload = {
    playerName: data.playerName,
    stage: data.stage,
    sentAt: data.sentAt,
    senderId: data.senderId,
  };

  for (const listener of listeners) {
    listener(normalized);
  }
});

export function subscribeStageAdvanced(listener: StageAdvancedListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function notifyStageAdvanced(playerName: string, stage: number): Promise<void> {
  if (!channel) {
    return;
  }

  channel.postMessage({
    playerName,
    stage,
    sentAt: Date.now(),
    senderId: localSenderId,
  } satisfies StageAdvancedPayload);
}
