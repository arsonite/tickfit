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

// React imports
import { useMemo } from 'react';

// Utility
import { formatMinutes, formatNumber, weekStats } from '@/tools/stats';

// Types
import type { tData } from '@/hooks/useTickfit';

interface iWeekSummaryProps {
    data: tData;
    monday: string;
}

/** What was trained in the week: volume, time, working sets and the sets per muscle area */
export const WeekSummary = ({ data, monday }: iWeekSummaryProps) => {
    const week = useMemo(
        () =>
            weekStats(
                {
                    entries: data.entries.rows,
                    exercises: data.exercises.rows,
                    planDays: data.planDays.rows,
                    plans: data.plans.rows,
                    sessions: data.sessions.rows,
                    sets: data.sets.rows,
                    slots: data.slots.rows,
                    workouts: data.workouts.rows,
                },
                monday,
            ),
        [data.entries.rows, data.exercises.rows, data.planDays.rows, data.plans.rows, data.sessions.rows, data.sets.rows, data.slots.rows, data.workouts.rows, monday],
    );
    if (!week.sessions) {
        return null;
    }

    const areas = Object.entries(week.areas).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const most = areas[0]?.[1] ?? 1;
    const tiles = [
        ['Volume', `${formatNumber(week.volume)} kg`],
        ['Time', week.minutes === null ? '–' : `${week.timed < week.sessions ? '~' : ''}${formatMinutes(week.minutes)}`],
        ['Working sets', formatNumber(week.working)],
    ];

    return (
        <section className='summary'>
            <div className='summary__tiles'>
                {tiles.map(([title, value]) => (
                    <div key={title} className='summary__tile'>
                        <span className='muted'>{title}</span>
                        <strong>{value}</strong>
                    </div>
                ))}
            </div>
            {areas.length > 0 && (
                <div className='summary__areas'>
                    {areas.map(([area, sets]) => (
                        <div key={area} className='summary__area'>
                            <span>{area}</span>
                            <i style={{ width: `${(sets / most) * 100}%` }} />
                            <b>{sets}</b>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
};
