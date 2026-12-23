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
import type { iExercise, iSet } from '@/types';

// Utility
import {
    distanceShown,
    distanceStored,
    distanceUnit,
    timeShown,
    timeStored,
    timeUnit,
} from '@/tools/training';

interface iSetFieldsProps {
    /** The set is a drop set: its weight is not typed, the field says which drop it is (1 for the first set after a normal one) */
    drop?: number;
    exercise?: iExercise;
    set: iSet;
    weighted: boolean;

    onChange: (patch: Partial<iSet>) => void;
}

const UNIT_LABEL = { km: 'km', meters: 'm', minutes: 'min', reps: 'reps', seconds: 's' };

const number = (text: string): number => Number(text.replace(',', '.')) || 0;

/** What a set counts as fields: reps, time, distance and weight, as far as its exercise has them */
export const SetFields = ({ drop, exercise, onChange, set, weighted }: iSetFieldsProps) => (
    <>
        {(!exercise || exercise.unit === 'reps') && (
            <label>
                <span className='set__cap'>reps</span>
                <input
                    type='number'
                    inputMode='decimal'
                    min={0}
                    value={set.value || ''}
                    onChange={(event) => onChange({ value: number(event.target.value) })}
                />
            </label>
        )}
        {exercise?.timed && (
            <label>
                <span className='set__cap'>{UNIT_LABEL[timeUnit(exercise)]}</span>
                <input
                    type='number'
                    inputMode='decimal'
                    min={0}
                    step='any'
                    value={timeShown(set.seconds, exercise) || ''}
                    onChange={(event) => onChange({ seconds: timeStored(number(event.target.value), exercise) })}
                />
            </label>
        )}
        {exercise?.distanced && (
            <label>
                <span className='set__cap'>{UNIT_LABEL[distanceUnit(exercise)]}</span>
                <input
                    type='number'
                    inputMode='decimal'
                    min={0}
                    step='any'
                    value={distanceShown(set.distance, exercise) || ''}
                    onChange={(event) => onChange({ distance: distanceStored(number(event.target.value), exercise) })}
                />
            </label>
        )}
        {weighted && (
            <label>
                <span className='set__cap'>kg</span>
                <input
                    type='number'
                    inputMode='decimal'
                    min={0}
                    step='any'
                    className={drop ? 'set__drop' : undefined}
                    disabled={Boolean(drop)}
                    placeholder={drop ? `−${drop} weight` : undefined}
                    value={drop ? '' : set.weight || ''}
                    onChange={(event) => onChange({ weight: number(event.target.value) })}
                />
            </label>
        )}
    </>
);
