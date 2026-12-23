/**
 * @license
 * Copyright (C) 2024-2026 Burak Günaydin
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3 of the License.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */


// Types
import type { iExercise } from '@/types';

/** The muscles to choose from, an exercise can have others too (typed in) */
const AREAS = [
    'chest',
    'lats',
    'upper back',
    'lower back',
    'traps',
    'front delts',
    'side delts',
    'rear delts',
    'biceps',
    'triceps',
    'forearms',
    'abs',
    'obliques',
    'glutes',
    'quads',
    'hamstrings',
    'calves',
    'adductors',
    'abductors',
    'pelvic floor',
    'full body',
];

/** The areas of an exercise, the main one first */
const areasOf = (exercise?: Pick<iExercise, 'areas'>): string[] =>
    (exercise?.areas ?? '')
        .split(',')
        .map((area) => area.trim().toLowerCase())
        .filter(Boolean);

const joinAreas = (areas: string[]): string => areas.join(', ');

export { AREAS, areasOf, joinAreas };
