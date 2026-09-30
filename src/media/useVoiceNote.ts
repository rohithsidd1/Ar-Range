export type VoiceNoteState = 'idle' | 'recording' | 'saved';

export const useVoiceNote = (): {
  supported: boolean;
  state: VoiceNoteState;
} => ({
  supported: false,
  state: 'idle',
});
