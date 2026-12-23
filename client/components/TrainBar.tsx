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
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

// Hooks
import type { tData } from '@/hooks/useTickfit';
import { useNow } from '@/hooks/useNow';

// Utility
import { clock, hasOpenRest, isRunning, justNow } from '@/tools/training';

import { useFlag } from '@/hooks/useRoute';

import { Icon } from '@/components/Icon';

// Types
import type { iSession, iSet } from '@/types';

// A rest that ran out longer ago than this does not start the next set by itself
const AUTO_START_WINDOW_MS = 10_000;

interface iTrainBarProps {
    /** Start the next set of the exercise when the rest is over */
    autoStart: boolean;
    data: tData;
    /** Pause between sets (s) when the workout has none of its own */
    defaultRest: number;
    session: iSession;
    vibrate: boolean;

    /** What a set is called, e.g. "Standing Calf Raises · set 2" */
    describe: (set: iSet) => string;
    /** The fields of a set (reps, kg ...), shown in the full screen timer so the lifter can stay there */
    fields?: (set: iSet) => ReactNode;
    /** The set after the one that runs, to show what comes next during a set */
    after?: iSet;
    /** The next set of the exercise (or superset) that is going on. Without one the lifter picks the next exercise. */
    next?: iSet;
    /** There is something left to pick */
    open: boolean;

    /** Finishes the set (and starts the rest by itself when the exercise goes on) */
    onFinish: (set: iSet) => void;
}

/**
 * The clock of the training and what is going on. While a set runs the bar is green. Inside an exercise or a superset
 * the rest starts by itself after a round and the next set is shown. When an exercise is done the lifter picks the
 * next one in the list, the rest can still be started by hand.
 */
export const TrainBar = ({
    after,
    autoStart,
    data,
    defaultRest,
    describe,
    fields,
    next,
    onFinish,
    open,
    session,
    vibrate,
}: iTrainBarProps) => {
    const now = useNow(true);
    // The timer as a screen of its own (in the address, so a reload keeps it)
    const [full, setFull] = useFlag('timer');
    const workout = data.workoutById.get(session.workout);
    const target = (workout?.rest_seconds || defaultRest) * 1000;
    const mine = data.sets.rows.filter((set) => set.session === session.id);

    const running = mine.find(isRunning);
    const resting = mine.find(hasOpenRest);
    const lastDone = mine.filter((set) => set.ended_at).sort((a, b) => (b.ended_at ?? 0) - (a.ended_at ?? 0))[0];
    const canRest = Boolean(lastDone && !resting && !lastDone.rest_started_at);
    const restDone = Boolean(lastDone?.rest_started_at && lastDone.rest_ended_at);

    const elapsed = resting ? now - (resting.rest_started_at ?? now) : 0;
    const over = Boolean(resting && target && elapsed > target);
    const due = Boolean(autoStart && resting && target && next && elapsed >= target);

    // The round is over and the lifter picks the next exercise: the full screen timer has done its job. Only the moment
    // it happens closes it, so it can be opened again.
    const picking = !running && !next;
    const wasPicking = useRef(picking);
    useEffect(() => {
        if (picking && !wasPicking.current && full) {
            setFull(false);
        }
        wasPicking.current = picking;
    }, [full, picking, setFull]);

    // A short buzz when the rest is used up, once per rest
    const buzzed = useRef<string | null>(null);
    useEffect(() => {
        if (vibrate && resting && over && buzzed.current !== resting.id) {
            buzzed.current = resting.id;
            navigator.vibrate?.(250);
        }
    }, [over, resting, vibrate]);

    // The rest is used up: on to the next set, which ends the rest. Only when it runs out while the page is open: a page that was
    // asleep or reloaded does not start a set the lifter is not ready for, the next set is one tap away.
    const nextId = next?.id;
    const started = useRef<string | null>(null);
    const seen = useRef<string | null>(null);
    useEffect(() => {
        if (!resting) {
            return;
        }
        if (!due) {
            seen.current = resting.id;
        } else if (
            seen.current === resting.id &&
            started.current !== resting.id &&
            nextId &&
            elapsed - target < AUTO_START_WINDOW_MS
        ) {
            started.current = resting.id;
            data.training.startSet(nextId);
        }
    }, [data.training, due, elapsed, nextId, resting, target]);

    const startNext = next && (
        <button className='trainbar__go' title={describe(next)} onClick={() => data.training.startSet(next.id)}>
            <Icon name='play' /> <span>{describe(next)}</span>
        </button>
    );

    // The set that runs can be corrected right away, during the rest the one that was just done (in case it was forgotten)
    const editable = running ?? lastDone;
    const fieldsBlock = full && fields && editable && (
        <div className='trainbar__fields'>
            <small>{running ? 'This set' : 'Last set'}</small>
            {fields(editable)}
        </div>
    );

    // The sets around the current moment as text, only on the whole screen
    const upcoming = running ? after : next;
    const trail = full && (
        <div className='trainbar__trail'>
            {[
                ['Previous', lastDone],
                ['Current', running],
                ['Next', upcoming],
            ].map(([label, set]) => (
                <div key={label as string} className={set ? '' : 'trainbar__trail--none'}>
                    <small>{label as string}</small>
                    <span>{set ? describe(set as iSet) : '–'}</span>
                </div>
            ))}
        </div>
    );

    return (
        <div
            className={`trainbar ${full ? 'trainbar--full' : ''} ${running ? 'trainbar--set' : resting ? `trainbar--rest ${over ? 'trainbar--over' : ''}` : ''}`}
        >
            <div className='trainbar__top'>
                <span className='trainbar__clock' title='Training time'>
                    {clock(now - (session.started_at ?? now))}
                </span>
                <span className={`trainbar__what ${full ? 'trainbar__what--hidden' : ''}`}>
                    {running
                        ? describe(running)
                        : next
                          ? `Next: ${describe(next)}`
                          : open
                            ? 'Pick the next exercise below'
                            : 'Nothing open anymore, finish the workout'}
                </span>
                <button
                    className='trainbar__size'
                    title={full ? 'Back to the page' : 'Timer on the whole screen'}
                    aria-label={full ? 'Back to the page' : 'Timer on the whole screen'}
                    onClick={() => setFull(!full)}
                >
                    <Icon name={full ? 'collapse' : 'expand'} size={20} />
                </button>
            </div>

            {trail}

            <div className='trainbar__row'>
                {running ? (
                    <>
                        <div className='trainbar__big'>
                            <small>Set</small>
                            {clock(now - (running.started_at ?? now))}
                        </div>
                        {fieldsBlock}
                        <button
                            className='trainbar__go'
                            onClick={() => !justNow(running.started_at) && onFinish(running)}
                        >
                            Finish set <Icon name='check' />
                        </button>
                    </>
                ) : resting ? (
                    <>
                        <div className='trainbar__big'>
                            <small>{over ? 'Rest over' : 'Rest'}</small>
                            {over ? `+${clock(elapsed - target)}` : clock(target - elapsed)}
                        </div>
                        {fieldsBlock}
                        {startNext ?? (
                            <button
                                className='trainbar__go trainbar__go--quiet'
                                onClick={() => data.training.endRest(session.id)}
                            >
                                Skip rest
                            </button>
                        )}
                    </>
                ) : (
                    <>
                        {fieldsBlock}
                        {canRest && (
                            <button
                                className='trainbar__go trainbar__go--quiet'
                                onClick={() => lastDone && data.training.startRest(lastDone.id)}
                            >
                                Start rest · {clock(target)}
                            </button>
                        )}
                        {startNext}
                        {!canRest && !next && restDone && (
                            <span className='muted'>
                                Rested {clock((lastDone?.rest_ended_at ?? 0) - (lastDone?.rest_started_at ?? 0))}
                            </span>
                        )}
                    </>
                )}
            </div>

            {resting && !over && target > 0 && (
                <div className='trainbar__track'>
                    <span className='trainbar__fill' style={{ width: `${Math.min(100, (elapsed / target) * 100)}%` }} />
                </div>
            )}
        </div>
    );
};

/** On the other pages: a training is going on, and the way back to it */
export const TrainBanner = ({ data, onOpen }: { data: tData; onOpen: (id: string) => void }) => {
    const session = data.training.session;
    const now = useNow(Boolean(session));
    if (!session) {
        return null;
    }
    return (
        <button className='trainbanner' onClick={() => onOpen(session.id)}>
            <span>Training · {data.workoutById.get(session.workout)?.name}</span>
            <strong>{clock(now - (session.started_at ?? now))}</strong>
        </button>
    );
};
