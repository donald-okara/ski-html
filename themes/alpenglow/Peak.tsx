import React from 'react';

// The mountain behind the title. The last light is on its peak.
const S = '1450 215';
const SHAPES: [colour: string, d: string][] = [
  ['far', 'M560 1080L820 800L900 842L1060 610L1150 700L1920 380V1080Z'],
  ['lit-2', `M${S}L1335 405L1272 446L1128 690L1046 742L830 1080H1500L1440 870L1500 700L1418 530L1482 400Z`],
  ['glow', `M${S}L1335 405L1272 446L1128 690L1196 662L1236 716L1310 610L1352 668L1418 530L1482 400Z`],
  ['lit-1', 'M1046 742L1128 690L1196 662L1236 716L1140 900L1080 880L960 1080H830Z'],
  ['lit-3', 'M1236 716L1310 610L1352 668L1418 530L1500 700L1440 870L1320 810Z'],
  ['dim-2', `M${S}L1562 384L1646 432L1794 650L1920 742V1080H1500L1440 870L1500 700L1418 530L1482 400Z`],
  ['dim-1', `M${S}L1562 384L1590 520L1520 600L1482 400Z`],
  ['dim-3', 'M1646 432L1794 650L1920 742V1080H1720L1640 840L1700 690L1590 520L1562 384Z'],
  ['dim-1', 'M1500 700L1590 760L1560 900L1640 1080H1500L1440 870Z'],
];

export const Peak: React.FC = () => (
  <svg className="alp-peak" viewBox="0 0 1920 1080" aria-hidden="true">
    <linearGradient id="alpenglow-peak" x1=".75" y1="0" x2=".35" y2="1">
      <stop style={{ stopColor: 'var(--alp-tail)' }} />
      <stop offset=".55" style={{ stopColor: 'var(--alp-tip)' }} />
      <stop offset="1" style={{ stopColor: 'var(--alp-lit-1)' }} />
    </linearGradient>
    {SHAPES.map(([colour, d], i) => <path key={i} d={d} fill={colour === 'glow' ? 'url(#alpenglow-peak)' : `var(--alp-${colour})`} />)}
    <g fill="none" stroke="var(--ski-board)" strokeWidth="9" strokeLinecap="round" className="alp-tracks">
      <path d="M1500 726C1440 790 1530 826 1470 884S1330 972 1366 1080" />
      <path d="M1516 732C1462 792 1556 832 1496 896S1376 984 1420 1080" />
    </g>
  </svg>
);
