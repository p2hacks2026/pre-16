import { createClient } from '@supabase/supabase-js';

export interface StageAdvancedPayload {
  playerName: string;
  stage: number;
  sentAt: number;
  senderId: string;
}

type StageAdvancedListener = (payload: StageAdvancedPayload) => void;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const localSenderId = `stage-progress-${Math.random().toString(36).slice(2)}`;
const listeners = new Set<StageAdvancedListener>();

const isRealtimeConfigured = Boolean(supabaseUrl && supabasePublishableKey);

if (!isRealtimeConfigured) {
  console.warn(
    '[stage-progress] Supabase Realtime is disabled. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable it.'
  );
}

const supabase =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey)
    : null;

const channel = supabase?.channel('stage-progress');

channel
  ?.on('broadcast', { event: 'stage_advanced' }, ({ payload }) => {
    const data = payload as Partial<StageAdvancedPayload>;
    if (
      typeof data.playerName !== 'string' ||
      typeof data.stage !== 'number' ||
      typeof data.sentAt !== 'number' ||
      typeof data.senderId !== 'string'
    ) {
      console.error('[stage-progress] Invalid payload received:', payload);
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
  })
  .subscribe((status) => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      console.error(`[stage-progress] Channel status: ${status}`);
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
    throw new Error(
      'Supabase Realtime is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
    );
  }

  const result = await channel.send({
    type: 'broadcast',
    event: 'stage_advanced',
    payload: {
      playerName,
      stage,
      sentAt: Date.now(),
      senderId: localSenderId,
    },
  });

  if (result !== 'ok') {
    throw new Error(`[stage-progress] Broadcast failed: ${result}`);
  }
}
