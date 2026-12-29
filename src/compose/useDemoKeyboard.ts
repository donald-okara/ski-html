import { useEffect, useState } from 'react';

const CHANNEL = 'demo-keyboard';

/** Tells the presenter window whether a live demo is receiving the keys. */
export const tellDemoKeyboard = (held: boolean) => {
  const bus = new BroadcastChannel(CHANNEL);
  bus.postMessage(held);
  bus.close();
};

export const useDemoKeyboard = () => {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const bus = new BroadcastChannel(CHANNEL);
    bus.onmessage = ({ data }: MessageEvent<boolean>) => setHeld(data);
    return () => bus.close();
  }, []);
  return held;
};
