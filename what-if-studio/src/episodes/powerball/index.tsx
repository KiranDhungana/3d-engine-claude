import { defineLedgerEpisode, Timeline, Ledger } from '../../engine';
import timeline from './timeline.json';
import ledger from './ledger.json';

// A ledger episode: drawn from data only (episode.json -> ledger.json). Rebuild with make.py.
export const powerball = defineLedgerEpisode('Powerball', timeline as Timeline, ledger as unknown as Ledger);
