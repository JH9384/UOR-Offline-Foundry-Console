import {
  createCenteredImpulseState,
  createSeededRandomState,
  type EcaConfig,
} from '../instruments/elementaryCellularAutomaton.ts';

export interface EcaTestVector {
  vectorId: string;
  category: 'BOUNDARY' | 'CLASS_REFERENCE' | 'CONSERVATION' | 'RANDOMIZED_DETERMINISTIC';
  description: string;
  config: EcaConfig;
}

export const ECA_REFERENCE_TEST_VECTORS: readonly EcaTestVector[] = [
  {
    vectorId: 'vec-rule0-zero-gen',
    category: 'BOUNDARY',
    description: 'Rule 0 with zero generations (identity history of length 1).',
    config: {
      rule: 0,
      width: 9,
      generations: 0,
      boundary: 'FIXED_ZERO',
      initialState: createCenteredImpulseState(9),
    },
  },
  {
    vectorId: 'vec-rule255-width1-periodic',
    category: 'BOUNDARY',
    description: 'Width-1 lattice under Rule 255 with periodic boundary.',
    config: {
      rule: 255,
      width: 1,
      generations: 5,
      boundary: 'PERIODIC',
      initialState: '0',
    },
  },
  {
    vectorId: 'vec-rule30-fixed-zero',
    category: 'CLASS_REFERENCE',
    description: 'Wolfram Rule 30 centered impulse, width 31, 16 generations, fixed-zero boundary.',
    config: {
      rule: 30,
      width: 31,
      generations: 16,
      boundary: 'FIXED_ZERO',
      initialState: createCenteredImpulseState(31),
    },
  },
  {
    vectorId: 'vec-rule90-periodic',
    category: 'CLASS_REFERENCE',
    description: 'Additive Sierpinski Rule 90, width 32, 16 generations, periodic boundary.',
    config: {
      rule: 90,
      width: 32,
      generations: 16,
      boundary: 'PERIODIC',
      initialState: createCenteredImpulseState(32),
    },
  },
  {
    vectorId: 'vec-rule110-periodic',
    category: 'CLASS_REFERENCE',
    description: 'Turing-complete Rule 110, width 25, 20 generations, periodic boundary.',
    config: {
      rule: 110,
      width: 25,
      generations: 20,
      boundary: 'PERIODIC',
      initialState: '0000000000001001101110000',
    },
  },
  {
    vectorId: 'vec-rule184-conservation',
    category: 'CONSERVATION',
    description: 'Traffic-flow Rule 184 preserving Hamming weight on periodic ring.',
    config: {
      rule: 184,
      width: 24,
      generations: 18,
      boundary: 'PERIODIC',
      initialState: '101100100111000101010010',
    },
  },
  {
    vectorId: 'vec-rand-rule73-seed1337',
    category: 'RANDOMIZED_DETERMINISTIC',
    description: 'Deterministic seeded random initial state (seed 1337) under Rule 73.',
    config: {
      rule: 73,
      width: 37,
      generations: 24,
      boundary: 'PERIODIC',
      initialState: createSeededRandomState(37, 1337),
    },
  },
  {
    vectorId: 'vec-rand-rule150-seed9001',
    category: 'RANDOMIZED_DETERMINISTIC',
    description: 'Deterministic seeded random initial state (seed 9001) under Rule 150.',
    config: {
      rule: 150,
      width: 29,
      generations: 20,
      boundary: 'FIXED_ZERO',
      initialState: createSeededRandomState(29, 9001),
    },
  },
] as const;
