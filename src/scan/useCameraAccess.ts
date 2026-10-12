import {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Camera, useCameraPermission} from 'react-native-vision-camera';

/**
 * CAMERA ACCESS — the single owner of the camera permission answer.
 *
 * Every scanner used to ask on mount and then trust the hook's first answer
 * forever. Two things broke on real phones: the mount-time ask could die
 * silently (no retry — the plate sat on "camera off" with no way back), and
 * granting in OS Settings never reached the mounted screen (the hook holds
 * its first answer, so Settings said ON while the plate still said off).
 *
 * This reads the OS answer fresh on every focus. A never-asked state asks
 * once per focus (so a lost first ask repairs itself); anything else is
 * reported as-is and the refused states keep their Open-settings card.
 */
export const useCameraAccess = () => {
  const {requestPermission} = useCameraPermission();
  const [status, setStatus] = useState(() => Camera.getCameraPermissionStatus());

  useFocusEffect(
    useCallback(() => {
      let live = true;
      const read = () => {
        const next = Camera.getCameraPermissionStatus();
        if (live) setStatus(next);
        return next;
      };
      if (read() === 'not-determined') {
        void requestPermission().then(() => {
          read();
        });
      }
      return () => {
        live = false;
      };
    }, [requestPermission]),
  );

  const request = useCallback(async (): Promise<boolean> => {
    await requestPermission();
    const next = Camera.getCameraPermissionStatus();
    setStatus(next);
    return next === 'granted';
  }, [requestPermission]);

  return {status, granted: status === 'granted', request};
};
