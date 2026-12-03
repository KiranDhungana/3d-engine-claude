import { loadArchive, archive, blenderSlot } from './archive.js';
import { diagram } from './diagram.js';
const ARC = await loadArchive(['sketch1822_p8.jpg', 'macgregor_watson.jpg', 'stock_1827.jpg', 'poyais_dollar.png']);
export const DURATION = 10;
export const CAPTIONS = [];
export const FADES = [];
export const TAGS = [[0.4, 4.9, 'October 1822', 'London']];
export const SHOTS = [
  { start: 0, end: 5.28, blender: 'desk', build: blenderSlot },
  { start: 5.28, end: 10, blender: 'papers', build: blenderSlot },
];
