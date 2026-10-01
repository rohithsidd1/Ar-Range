import {useCallback, useEffect, useRef, useState} from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import RNFS from 'react-native-fs';
import AudioRecorderPlayer, {
  AudioEncoderAndroidType,
  AudioSourceAndroidType,
  AVEncoderAudioQualityIOSType,
  AVEncodingOption,
  OutputFormatAndroidType,
} from 'react-native-audio-recorder-player';

import {useAppData} from '../store/AppStore';
import {signedUrl, uploadFile, voicePath} from './storage';

export type VoiceNoteState =
  | 'idle'
  | 'recording'
  | 'recorded'
  | 'uploading'
  | 'failed';

const MAX_SECONDS = 30;

const arp = new AudioRecorderPlayer();
void arp.setSubscriptionDuration(0.1);

let activePlayUrl: string | null = null;

const AUDIO_SET = {
  AVFormatIDKeyIOS: AVEncodingOption.aac,
  AVEncoderAudioQualityKeyIOS: AVEncoderAudioQualityIOSType.low,
  AVNumberOfChannelsKeyIOS: 1,
  AVEncoderBitRateKeyIOS: 32000,
  AudioSourceAndroid: AudioSourceAndroidType.MIC,
  OutputFormatAndroid: OutputFormatAndroidType.MPEG_4,
  AudioEncoderAndroid: AudioEncoderAndroidType.AAC,
  AudioEncodingBitRateAndroid: 32000,
  AudioSamplingRateAndroid: 22050,
  AudioChannelsAndroid: 1,
};

const fmt = (totalSeconds: number): string => {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const useVoiceNote = (): {
  supported: boolean;
  state: VoiceNoteState;
  seconds: number;
  duration: number;
  playing: boolean;
  localUri: string | null;
  start: () => Promise<boolean>;
  stop: () => Promise<void>;
  discard: () => void;
  upload: (lineId: string) => Promise<string | null>;
  play: (pathOrUrl: string) => Promise<void>;
  stopPlay: () => Promise<void>;
} => {
  const app = useAppData();
  const [state, setState] = useState<VoiceNoteState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const appRef = useRef(app);
  appRef.current = app;
  const localRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordingRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const stop = useCallback(async (): Promise<void> => {
    clearTimer();
    arp.removeRecordBackListener();
    if (!recordingRef.current) return;
    recordingRef.current = false;
    try {
      const uri = await arp.stopRecorder();
      if (uri) localRef.current = uri;
      setLocalUri(localRef.current);
      setState(localRef.current ? 'recorded' : 'idle');
    } catch {
      setLocalUri(localRef.current);
      setState(localRef.current ? 'recorded' : 'idle');
    }
  }, []);

  const stopRef = useRef(stop);
  stopRef.current = stop;

  useEffect(
    () => () => {
      clearTimer();
      arp.removeRecordBackListener();
      if (recordingRef.current) {
        recordingRef.current = false;
        void arp.stopRecorder().catch(() => {});
      }
    },
    [],
  );

  const start = useCallback(async (): Promise<boolean> => {
    if (recordingRef.current) return true;
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        appRef.current.say('Microphone permission is off');
        return false;
      }
    }
    try {
      const path = `${RNFS.DocumentDirectoryPath}/voice-${Date.now()}.m4a`;
      localRef.current = null;
      setLocalUri(null);
      arp.addRecordBackListener(e => {
        setSeconds(Math.floor(e.currentPosition / 1000));
      });
      await arp.startRecorder(path, AUDIO_SET);
      recordingRef.current = true;
      localRef.current = path;
      setSeconds(0);
      setState('recording');
      timerRef.current = setTimeout(() => {
        void stopRef.current();
      }, MAX_SECONDS * 1000);
      return true;
    } catch {
      arp.removeRecordBackListener();
      appRef.current.say('Microphone permission is off');
      return false;
    }
  }, []);

  const discard = useCallback(() => {
    clearTimer();
    arp.removeRecordBackListener();
    recordingRef.current = false;
    const uri = localRef.current;
    localRef.current = null;
    setLocalUri(null);
    setSeconds(0);
    setState('idle');
    if (uri) {
      const plain = uri.startsWith('file://') ? uri.slice(7) : uri;
      void RNFS.unlink(plain).catch(() => {});
    }
  }, []);

  const upload = useCallback(async (lineId: string): Promise<string | null> => {
    const uri = localRef.current;
    const godownId = appRef.current.godownId;
    if (!uri || !godownId) return null;
    setState('uploading');
    const res = await uploadFile(
      'voice-notes',
      voicePath(godownId, lineId),
      uri,
      'audio/mp4',
    );
    if (!res.ok) {
      setState('failed');
      return null;
    }
    setState('recorded');
    return res.path;
  }, []);

  const stopPlay = useCallback(async (): Promise<void> => {
    arp.removePlayBackListener();
    activePlayUrl = null;
    setPlaying(false);
    try {
      await arp.stopPlayer();
    } catch {
      // already stopped
    }
  }, []);

  const play = useCallback(
    async (pathOrUrl: string): Promise<void> => {
      const url =
        pathOrUrl.startsWith('http') ||
        pathOrUrl.startsWith('/') ||
        pathOrUrl.startsWith('file://')
          ? pathOrUrl
          : await signedUrl(pathOrUrl);
      if (!url) {
        appRef.current.say('Could not load voice note.');
        return;
      }
      if (activePlayUrl != null && activePlayUrl !== url) {
        try {
          await arp.stopPlayer();
        } catch {
          // ignore
        }
        arp.removePlayBackListener();
      }
      activePlayUrl = url;
      arp.addPlayBackListener(e => {
        setSeconds(Math.floor(e.currentPosition / 1000));
        setDuration(Math.floor(e.duration / 1000));
        if (e.isFinished) {
          activePlayUrl = null;
          setPlaying(false);
          arp.removePlayBackListener();
        }
      });
      setPlaying(true);
      try {
        await arp.startPlayer(url);
      } catch {
        activePlayUrl = null;
        setPlaying(false);
        arp.removePlayBackListener();
        appRef.current.say('Could not play voice note.');
      }
    },
    [],
  );

  return {
    supported: true,
    state,
    seconds,
    duration,
    playing,
    localUri,
    start,
    stop,
    discard,
    upload,
    play,
    stopPlay,
  };
};

export const formatVoiceSeconds = fmt;
