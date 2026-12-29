import React, { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/** A QR code, always dark on white so that cameras can read it. */
const QrCode: React.FC<{ text: string }> = ({ text }) => {
  const { path, size } = useMemo(() => {
    qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)];
    const code = qrcode(0, 'M');
    code.addData(text);
    code.make();
    const size = code.getModuleCount();
    let path = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { path, size };
  }, [text]);
  const link = /^https?:/i.test(text);
  return (
    <figure className="ski-qr">
      <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label={`QR code for ${text}`} shapeRendering="crispEdges">
        <rect x="-4" y="-4" width={size + 8} height={size + 8} fill="#fff" />
        <path d={path} fill="#000" />
      </svg>
      <figcaption>{link ? <a href={text}>{text.replace(/^https?:\W+/i, '')}</a> : text}</figcaption>
    </figure>
  );
};
export default QrCode;
