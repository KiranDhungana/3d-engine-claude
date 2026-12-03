import { loadArchive } from './archive.js';
import { diagram } from './diagram.js';
const ARC = await loadArchive(['macgregor_watson.jpg', 'poyais_dollar.png', 'stock_1827.jpg', 'hastie1823_p6.jpg']);
export const DURATION = 9;
export const CAPTIONS = [];
export const FADES = [];
export const SHOTS = [
  { start: 0, end: 9, build: ({ makeStage, W, H }) => diagram({ makeStage, W, H }, {
      dur: 9, title: 'THE POYAIS SCHEME',
      nodes: [
        { id: 'mac', label: 'GREGOR MACGREGOR', sub: '"Cazique of Poyais"', img: ARC['macgregor_watson.jpg'], at: [0.5, 0.25], t: 0.2 },
        { id: 'bonds', label: 'POYAIS BONDS', sub: '£200,000 · Oct 1822', img: ARC['stock_1827.jpg'], at: [0.2, 0.68], t: 1.2, color: '#ffc04d' },
        { id: 'land', label: 'LAND & BANKNOTES', sub: 'sold to settlers', img: ARC['poyais_dollar.png'], at: [0.5, 0.7], t: 1.6, color: '#ffc04d' },
        { id: 'ships', label: '~250 SETTLERS', sub: '2 ships · 1822-23', img: ARC['hastie1823_p6.jpg'], at: [0.8, 0.68], t: 2.0, color: '#ff4d4d' },
      ],
      links: [{ from: 'mac', to: 'bonds', t: 0.9, label: 'sold in London', flow: true }, { from: 'mac', to: 'land', t: 1.3, flow: true }, { from: 'land', to: 'ships', t: 2.6, color: '#ff4d4d', curve: true, label: 'sailed' }],
      focus: [[4.2, 'ships', 1.7], [6.8, null, 1]] }) },
];
