import type { Game } from '../../shared';
import { DdoReader } from './ddo';
import { Eq2Reader } from './eq2';
import type { GameOptions, GameReader } from './game';
import { OtherGameReader } from './other';

export function createGameReaders(options: GameOptions): Record<Game, GameReader> {
  return {
    eq2: new Eq2Reader(options),
    ddo: new DdoReader(options),
    other: new OtherGameReader(options),
  };
}
