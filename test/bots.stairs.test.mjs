// How hard are the levels for a person? Each should be a step up, not a cliff.
import { EASY, HARD, MEDIUM, stair } from './bots-lab.mjs';

stair(EASY, 0.5, 0.95);
stair(MEDIUM, 0.25, 0.75);
stair(HARD, 0.05, 0.45);
