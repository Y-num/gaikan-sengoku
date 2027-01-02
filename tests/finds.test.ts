/** 街の落とし物。1日に3つ、同じ日に2度は拾えない */
import { expect, it } from 'vitest';
import { FINDS, findsOf, isFindKey, pickUp } from '../src/saga/finds';
import { newGame, readBack } from '../src/saga/game';
import { passDay } from '../src/saga/towns';
import { TOWN_IDS } from '../src/saga/wares';

it('拾うと物が増え、次の日にはまた落ちている', () => {
  const g = newGame('noa'); const sum = () => g.gold + Object.values(g.bag).reduce((a, n) => a + n, 0) + Object.values(g.parts).reduce((a, n) => a + (n ?? 0), 0);
  for (const at of TOWN_IDS) { g.at = at; passDay(g); expect(findsOf(g)).toHaveLength(FINDS); for (let i = 0; i < FINDS; i++) { const n = sum(); expect(pickUp(g, i)).toMatch(/拾った$/); expect(sum()).toBeGreaterThan(n); expect(sum() - n).toBeLessThan(80); expect(pickUp(g, i)).toBeNull(); } expect(findsOf(g)).toHaveLength(0); }
  expect(pickUp(g, 9)).toBeNull(); expect(isFindKey('find:fort:1')).toBe(true); expect(isFindKey('find:nowhere:1')).toBe(false);
  const b = readBack(JSON.stringify(g))!; expect(findsOf(b)).toHaveLength(0); passDay(b); expect(findsOf(b)).toHaveLength(FINDS);
});
