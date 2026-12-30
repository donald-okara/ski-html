import React from 'react';
import { outerSize, screenOf, type Phone } from './phones';

interface PhoneFrameProps {
  phone: Phone;
  piece: { width: number; height: number; fullScreen?: boolean; statusBar?: 'dark' | 'light'; dark?: boolean };
  children: React.ReactNode;
}

const part = (of: number, whole: number) => `${(of / whole) * 100}%`;
/** A radius in the scale of the phone. The two numbers are parts of the width and of the height. */
const round = (radius: number, { width, height }: { width: number; height: number }) => `${part(radius, width)} / ${part(radius, height)}`;

/** Draws a phone, with a piece on its screen. Everything is a part of its size, so it is right at any size. */
export const PhoneFrame: React.FC<PhoneFrameProps> = ({ phone, piece, children }) => {
  const outer = outerSize(piece, phone);
  const screen = screenOf(piece);
  const { edge, camera } = phone;
  const ink = (piece.statusBar ?? (piece.dark ? 'light' : 'dark')) === 'dark' ? '#1c1c1c' : '#fff';
  return (
    <div className="ski-phone" data-phone={phone.id} style={{ aspectRatio: `${outer.width} / ${outer.height}` }}>
      {phone.buttons.map(({ side, at, long }, i) => (
        <i key={i} className="ski-phone-button" style={{ [side]: part(-3, outer.width), top: part(at, 1), width: part(5, outer.width), height: part(long, 1) }} />
      ))}
      <div className="ski-phone-body" style={{ background: phone.body, borderRadius: round(phone.corner + edge, outer) }} />
      <div
        className="ski-phone-glass"
        style={{ inset: `${part(edge, outer.height)} ${part(edge, outer.width)}`, borderRadius: round(phone.corner, screen), background: piece.dark ? '#000' : '#fff' }}
      >
        {piece.fullScreen ? children : (
          <div className="ski-phone-part" style={{ width: part(Math.min(piece.width, screen.width), screen.width), aspectRatio: `${piece.width} / ${piece.height}` }}>{children}</div>
        )}
        {/* The export leaves this room empty, because each phone fills it in its own way. */}
        <svg className="ski-phone-top" viewBox={`0 0 ${screen.width} ${screen.height}`} aria-hidden="true">
          <g fill={ink}>
            <text x={phone.corner * 0.55 + 16} y={camera.top + camera.height / 2 + 5.5} fontSize="15.5" fontWeight="600">9:41</text>
            <g transform={`translate(${screen.width - phone.corner * 0.55 - 58} ${camera.top + camera.height / 2 - 6})`}>
              <path d="M8 12 0 3.6a11.5 11.5 0 0 1 16 0Z" />
              <rect x="22" y="0.6" width="20" height="10.8" rx="3" fillOpacity="0.35" />
              <rect x="22" y="0.6" width="15" height="10.8" rx="3" />
              <rect x="42.8" y="4" width="1.8" height="4" rx="0.9" fillOpacity="0.5" />
            </g>
          </g>
          <rect x={(screen.width - camera.width) / 2} y={camera.top} width={camera.width} height={camera.height} rx={camera.height / 2} fill="#000" />
          <rect x={(screen.width - 118) / 2} y={screen.height - 13} width="118" height="4.5" rx="2.25" fill="#8a8a8a" />
        </svg>
      </div>
    </div>
  );
};
