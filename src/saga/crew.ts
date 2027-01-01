/** いま、その場にいるか。隊を分けている間は、離れた者を数えない */
import type { Trip } from './types';
export const present = (t: Trip | null | undefined, id: string) => !t || ((!t.split || t.split.includes(id)) && !t.away?.who.includes(id) && !t.band?.who.includes(id));
