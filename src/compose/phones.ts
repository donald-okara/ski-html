import { PHONES, type PhoneId } from '../format/demoLine.mjs';

// The phones a slide can draw around a piece. They are drawn, not photographed,
// and never part of the exported files, so a writer can change the phone without
// a new export.
//
// One export fits them all: the screen of every phone here takes the shape of the
// export. Real ones differ a little (20:9 or 19.5:9). What makes a phone look like
// itself is the camera, the corners, the edge and the buttons, and those are its own.

/** A phone with a screen 412 wide, like the export. All sizes are in that scale. */
export interface Phone {
  id: PhoneId;
  name: string;
  edge: number;
  body: string;
  /** Radius of the screen's corners. */
  corner: number;
  /** The camera, from the top of the screen. An island is wider than it is tall. */
  camera: { top: number; width: number; height: number };
  /** Buttons: which side, how far down and how long, as parts of the height. */
  buttons: { side: 'left' | 'right'; at: number; long: number }[];
}

export const SCREEN = { width: 412, height: 915 };

const SPECS: Record<PhoneId, Omit<Phone, 'id' | 'name'>> = {
  'pixel-8': { edge: 15, body: '#1f1f1f', corner: 38, camera: { top: 15, width: 24, height: 24 }, buttons: [{ side: 'right', at: 0.24, long: 0.07 }, { side: 'right', at: 0.35, long: 0.13 }] },
  'galaxy-s26': { edge: 10, body: '#121212', corner: 26, camera: { top: 14, width: 20, height: 20 }, buttons: [{ side: 'right', at: 0.2, long: 0.13 }, { side: 'right', at: 0.37, long: 0.08 }] },
  'iphone-17': {
    edge: 12, body: '#1a1a1a', corner: 58, camera: { top: 12, width: 122, height: 34 },
    buttons: [{ side: 'left', at: 0.17, long: 0.04 }, { side: 'left', at: 0.24, long: 0.075 }, { side: 'left', at: 0.33, long: 0.075 }, { side: 'right', at: 0.27, long: 0.11 }],
  },
  'pixel-fold': { edge: 14, body: '#1f1f1f', corner: 22, camera: { top: 14, width: 20, height: 20 }, buttons: [{ side: 'right', at: 0.27, long: 0.06 }, { side: 'right', at: 0.36, long: 0.12 }] },
};

export const phoneOf = (id: PhoneId): Phone => ({ ...PHONES.find((one) => one.id === id)!, ...SPECS[id] });

interface Framed {
  width: number;
  height: number;
  fullScreen?: boolean;
}

/** The phone around a piece. A full screen gets one unless the writer says no; a component only when asked. */
export const phoneFor = ({ fullScreen }: Pick<Framed, 'fullScreen'>, frame?: string): Phone | undefined => {
  const id = PHONES.find((one) => one.id === frame)?.id ?? (fullScreen && !frame ? 'pixel-8' : undefined);
  return id && phoneOf(id);
};

/** The screen inside the phone. A component is shown at its real size on an empty one. */
export const screenOf = ({ width, height, fullScreen }: Framed) => (fullScreen ? { width, height } : SCREEN);

/** Everything together: the phone if there is one, or the piece itself. */
export const outerSize = (piece: Framed, phone?: Phone) => {
  if (!phone) return { width: piece.width, height: piece.height };
  const screen = screenOf(piece);
  return { width: screen.width + 2 * phone.edge, height: screen.height + 2 * phone.edge };
};
