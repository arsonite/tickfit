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

// TeaType
import {
    TeaAutocomplete,
    TeaButton,
    TeaCheckbox,
    TeaInput,
    TeaSelect,
    TeaTextarea,
    useConfirm,
} from '@teatype/components';

// Components
import { DraftBar } from '@/components/DraftBar';
import { Thumb } from '@/components/Thumb';

// Hooks
import { changedFields, createDrafts } from '@/hooks/useDraft';
import { useFlag, useParam, useSelected } from '@/hooks/useRoute';
import type { tData } from '@/hooks/useTickfit';

// Utility
import { familyOf } from '@/tools/training';

import { Icon } from '@/components/Icon';

// Types
import type { iSlot, iWorkout, tKind } from '@/types';

interface iWorkoutsViewProps {
    data: tData;
}

const KINDS: { label: string; value: tKind }[] = [
    { label: 'Strength', value: 'strength' },
    { label: 'Cardio', value: 'cardio' },
    { label: 'Rest day', value: 'rest' },
];

interface iState {
    slots: iSlot[];
    workout: iWorkout;
}

// The changes are what differs from the origin, so what changed elsewhere meanwhile is not set back
interface iDraft extends iState {
    origin: iState;
}

const useDrafts = createDrafts<iDraft>();

// Lines that are new in a draft are known by this until they are saved
let drafted = 0;

const without = ({ id: _id, ...rest }: iSlot) => rest; // eslint-disable-line @typescript-eslint/no-unused-vars

/** The main lines (warm-up first) with the alternatives to each */
const linesIn = (slots: iSlot[]) =>
    slots
        .filter((slot) => !slot.alternative_of)
        .sort((a, b) => Number(Boolean(b.warmup)) - Number(Boolean(a.warmup)) || a.position - b.position)
        .map((main) => ({
            main,
            alternatives: slots.filter((slot) => slot.alternative_of === main.id).sort((a, b) => a.position - b.position),
        }));

const number = (text: string): number => Math.max(0, Math.round(Number(text))) || 0;

/** The workouts and the exercises in them, edited in place */
export const WorkoutsView = ({ data }: iWorkoutsViewProps) => {
    const confirm = useConfirm();
    const drafts = useDrafts();
    const [selected, setSelected] = useSelected();
    const [showArchived, setShowArchived] = useFlag('archived');
    const [search, setSearch] = useParam('q');

    const workouts = [...data.workoutList].sort((a, b) => a.name.localeCompare(b.name));
    // Old versions and what was imported: kept for the stats, shown read-only
    const archived = data.workouts.rows
        .filter((row) => row.archived && row.name.toLowerCase().includes(search.trim().toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name) || (b.version ?? 1) - (a.version ?? 1));
    const archivedCount = data.workouts.rows.filter((row) => row.archived).length;
    const workout = data.workoutById.get(selected ?? '') ?? workouts[0];
    const savedLines = workout ? data.linesOf(workout.id) : [];
    // What the editor shows: the unsaved changes, or what is saved
    const draft = workout ? drafts.get(workout.id) : undefined;
    const shown: iDraft | undefined = workout
        ? (draft ?? {
              origin: { slots: data.slots.rows.filter((slot) => slot.workout === workout.id), workout },
              slots: data.slots.rows.filter((slot) => slot.workout === workout.id),
              workout,
          })
        : undefined;
    const view = shown?.workout;
    const lines = shown ? linesIn(shown.slots) : [];
    const locked = workout ? data.isLocked(workout.id) : false;
    const exercises = [...data.exerciseList].sort((a, b) => a.name.localeCompare(b.name));
    const exerciseOptions = exercises.map((exercise) => ({ label: exercise.name, value: exercise.id }));
    // A line can still use an exercise that was archived afterwards
    const optionsFor = (current: string) => {
        const away = data.exerciseById.get(current);
        return away?.archived
            ? [{ label: `${away.name} (archived)`, value: away.id }, ...exerciseOptions]
            : exerciseOptions;
    };

    // Nothing is saved before Save: a draft takes the changes (see save)
    const update = (apply: (current: iDraft) => iDraft) => {
        if (workout && shown) {
            drafts.set(workout.id, apply(shown));
        }
    };
    const edit = (changes: Partial<iWorkout>) =>
        update((current) => ({ ...current, workout: { ...current.workout, ...changes } }));
    const editSlot = (id: string, changes: Partial<iSlot>) =>
        update((current) => ({
            ...current,
            slots: current.slots.map((slot) => (slot.id === id ? { ...slot, ...changes } : slot)),
        }));

    /** Puts the draft into the data: a workout that was trained becomes a new version (see editable of useTickfit) */
    const save = async () => {
        if (!workout || !draft) {
            return;
        }
        const saved = draft.origin.slots;
        const kept = new Set(draft.slots.map((slot) => slot.id));
        const removed = saved.filter((slot) => !kept.has(slot.id));
        const logged = data.entries.current().some((entry) => removed.some((slot) => slot.id === entry.slot || slot.id === entry.chosen));
        if (!locked && logged) {
            const ok = await confirm({
                title: 'Remove exercises',
                message: 'What was logged for the exercises that were removed is deleted with them.',
                confirmText: 'Save',
                variant: 'danger',
            });
            if (!ok) {
                return;
            }
        }

        const target = data.editable(workout.id);
        const slot = (id: string) => target.slots.get(id) ?? id;
        const changes = changedFields(draft.origin.workout, draft.workout);
        if (Object.keys(changes).length) {
            data.workouts.patch(target.id, changes);
        }
        data.removeSlots(removed.map((row) => slot(row.id)));
        draft.slots.forEach((row) => {
            const before = saved.find((old) => old.id === row.id);
            const delta = before ? changedFields(before, row) : {};
            if (Object.keys(delta).length) {
                data.slots.patch(slot(row.id), delta);
            }
        });
        const fresh = draft.slots.filter((row) => !saved.some((old) => old.id === row.id));
        const mains = fresh.filter((row) => !row.alternative_of);
        const made = new Map(
            data.slots
                .addMany(mains.map((row) => ({ ...without(row), workout: target.id })))
                .map((row, index) => [mains[index].id, row.id]),
        );
        const alternatives = fresh.filter((row) => row.alternative_of);
        if (alternatives.length) {
            data.slots.addMany(
                alternatives.map((row) => ({
                    ...without(row),
                    alternative_of: made.get(row.alternative_of as string) ?? slot(row.alternative_of as string),
                    workout: target.id,
                })),
            );
        }

        drafts.drop(workout.id);
        if (target.id !== workout.id) {
            setSelected(target.id);
        }
        data.success('Workout saved');
    };

    const create = () => {
        setSelected(data.workouts.add({ kind: 'strength', name: 'New workout' }).id);
        data.success('Workout created');
    };

    const duplicate = () => {
        if (!workout) {
            return;
        }
        const copy = data.workouts.add({
            focus: workout.focus,
            kind: workout.kind,
            name: `${workout.name} (copy)`,
            notes: workout.notes,
            rest_seconds: workout.rest_seconds,
        });
        const mains = data.slots.addMany(
            savedLines.map(({ main }) => ({
                exercise: main.exercise,
                notes: main.notes,
                position: main.position,
                rep_max: main.rep_max,
                rep_min: main.rep_min,
                sets: main.sets,
                superset: main.superset,
                warmup: main.warmup,
                workout: copy.id,
            })),
        );
        data.slots.addMany(
            savedLines.flatMap(({ alternatives }, index) =>
                alternatives.map((slot) => ({
                    alternative_of: mains[index].id,
                    exercise: slot.exercise,
                    position: slot.position,
                    rep_max: slot.rep_max,
                    rep_min: slot.rep_min,
                    sets: slot.sets,
                    workout: copy.id,
                })),
            ),
        );
        setSelected(copy.id);
        data.success('Workout duplicated');
    };

    const archive = async () => {
        const used = data.planDays.rows.filter(
            (day) => day.workout === workout?.id && data.plans.rows.some((plan) => plan.id === day.plan && plan.active),
        );
        if (used.length) {
            const ok = await confirm({
                title: 'Archive workout',
                message: `${workout?.name} is a day of ${used.length === 1 ? 'an active plan' : `${used.length} active plans`}. The plan keeps it, but it can not be picked for new days until it is unarchived.`,
                confirmText: 'Archive',
            });
            if (!ok) {
                return;
            }
        }
        if (workout) {
            data.workouts.patch(workout.id, { archived: true });
            data.success('Workout archived');
        }
    };

    const remove = async () => {
        if (!workout) {
            return;
        }
        const family = familyOf(workout);
        const versions = new Set(data.workouts.rows.filter((row) => familyOf(row) === family).map((row) => row.id));
        const days = data.sessions.rows.filter((session) => versions.has(session.workout)).length;
        const ok = await confirm({
            title: 'Delete workout',
            message: days
                ? `${workout.name} is on ${days} day${days === 1 ? '' : 's'}${versions.size > 1 ? ` in ${versions.size} versions` : ''}. They are deleted with everything that was logged.`
                : `Delete ${workout.name}?`,
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (ok) {
            drafts.drop(workout.id);
            setSelected(null);
            data.removeWorkout(workout.id);
        }
    };

    const addLine = (warmup: boolean) => {
        if (!workout || !exercises.length) {
            return;
        }
        const last = Math.max(-1, ...lines.map(({ main }) => main.position));
        update((current) => ({
            ...current,
            slots: [
                ...current.slots,
                {
                    exercise: exercises[0].id,
                    id: `new:${++drafted}`,
                    position: last + 1,
                    rep_max: warmup ? 10 : 0,
                    rep_min: warmup ? 5 : 0,
                    sets: warmup ? 1 : 3,
                    warmup,
                    workout: current.workout.id,
                },
            ],
        }));
    };

    const addAlternative = (main: iSlot, count: number) =>
        update((current) => ({
            ...current,
            slots: [
                ...current.slots,
                {
                    alternative_of: main.id,
                    exercise: exercises[0].id,
                    id: `new:${++drafted}`,
                    position: count,
                    rep_max: main.rep_max,
                    rep_min: main.rep_min,
                    sets: main.sets,
                    workout: current.workout.id,
                },
            ],
        }));

    // A line goes with its alternatives
    const dropSlot = (id: string) =>
        update((current) => ({
            ...current,
            slots: current.slots.filter((slot) => slot.id !== id && slot.alternative_of !== id),
        }));

    // Lines are moved within their group, the warm-up stays before the others
    const move = (group: typeof lines, index: number, delta: number) => {
        const other = group[index + delta];
        if (other) {
            const [here, there] = [group[index].main, other.main];
            update((current) => ({
                ...current,
                slots: current.slots.map((slot) =>
                    slot.id === here.id
                        ? { ...slot, position: there.position }
                        : slot.id === there.id
                          ? { ...slot, position: here.position }
                          : slot,
                ),
            }));
        }
    };

    const warmupLines = lines.filter(({ main }) => main.warmup);
    const mainLines = lines.filter(({ main }) => !main.warmup);

    const counts = (slot: iSlot, withSets: boolean) => (
        <div className={`slot__counts ${withSets ? '' : 'slot__counts--two'}`}>
            {withSets && (
                <TeaInput
                    label='Sets'
                    type='number'
                    min={1}
                    value={slot.sets || ''}
                    onChange={(event) => editSlot(slot.id, { sets: number(event.target.value) || 1 })}
                />
            )}
            <TeaInput
                label='Reps from'
                type='number'
                min={0}
                value={slot.rep_min || ''}
                onChange={(event) => editSlot(slot.id, { rep_min: number(event.target.value) })}
            />
            <TeaInput
                label='Reps to'
                type='number'
                min={0}
                value={slot.rep_max || ''}
                onChange={(event) => editSlot(slot.id, { rep_max: number(event.target.value) })}
            />
        </div>
    );

    const renderLine = ({ main, alternatives }: (typeof lines)[number], index: number, group: typeof lines) => (
        <div key={main.id} className='slot'>
            <div className='slot__main'>
                <div className='slot__who'>
                    <Thumb exercise={data.exerciseById.get(main.exercise)} />
                    <TeaAutocomplete
                        className='slot__exercise'
                        value={main.exercise}
                        options={optionsFor(main.exercise)}
                        onChange={(exercise) => editSlot(main.id, { exercise })}
                    />
                </div>
                {counts(main, true)}
            </div>
            {data.exerciseById.get(main.exercise)?.notes && (
                <p className='slot__hint' title='Notes of the exercise, edited in Exercises'>
                    {data.exerciseById.get(main.exercise)?.notes}
                </p>
            )}
            <TeaInput
                placeholder='Notes, e.g. *includes drop sets'
                value={main.notes ?? ''}
                onChange={(event) => editSlot(main.id, { notes: event.target.value })}
            />
            <div className='slot__tools'>
                {index > 0 && (
                    <TeaCheckbox
                        label='Superset with above'
                        checked={!!main.superset}
                        onChange={(superset) => editSlot(main.id, { superset })}
                    />
                )}
                <span className='grow' />
                <button className='mini' title='Up' disabled={index === 0} onClick={() => move(group, index, -1)}>
                    <Icon name='arrow-up' />
                </button>
                <button
                    className='mini'
                    title='Down'
                    disabled={index === group.length - 1}
                    onClick={() => move(group, index, 1)}
                >
                    <Icon name='arrow-down' />
                </button>
                <button className='mini' title='Remove exercise' onClick={() => dropSlot(main.id)}>
                    <Icon name='close' />
                </button>
            </div>
            {alternatives.length > 0 && (
                <div className='slot__alts'>
                    {alternatives.map((alternative) => (
                        <div key={alternative.id} className='slot__alt'>
                            <span className='slot__tag'>Alternative</span>
                            <TeaAutocomplete
                                className='slot__exercise'
                                value={alternative.exercise}
                                options={optionsFor(alternative.exercise)}
                                onChange={(exercise) => editSlot(alternative.id, { exercise })}
                            />
                            {counts(alternative, false)}
                            <button
                                className='mini'
                                title='Remove alternative'
                                onClick={() => dropSlot(alternative.id)}
                            >
                                <Icon name='close' />
                            </button>
                        </div>
                    ))}
                </div>
            )}
            <button
                className='link'
                disabled={!exercises.length}
                onClick={() => addAlternative(main, alternatives.length)}
            >
                + Alternative
            </button>
        </div>
    );

    // Lines that are done in turns share one frame
    const renderGroup = (group: typeof lines) =>
        group
            .reduce<(typeof lines)[]>((blocks, line, index) => {
                if (index > 0 && line.main.superset) {
                    blocks[blocks.length - 1].push(line);
                } else {
                    blocks.push([line]);
                }
                return blocks;
            }, [])
            .map((block) =>
                block.length > 1 ? (
                    <div key={block[0].main.id} className='superset superset--edit'>
                        <span className='superset__tag'>Superset · done in turns</span>
                        {block.map((line) => renderLine(line, group.indexOf(line), group))}
                    </div>
                ) : (
                    renderLine(block[0], group.indexOf(block[0]), group)
                ),
            );

    return (
        <div className='page page--split'>
            <aside className='list'>
                <header className='page__head'>
                    <h1>Workouts</h1>
                    <TeaButton size='small' theme='filled' onClick={() => void create()}>
                        New
                    </TeaButton>
                </header>
                {workouts.map((row) => (
                    <button
                        key={row.id}
                        className={`list__item ${row.id === workout?.id ? 'list__item--on' : ''}`}
                        onClick={() => setSelected(row.id)}
                    >
                        {row.name}
                        {drafts.has(row.id) ? (
                            <span className='badge badge--draft'>Unsaved</span>
                        ) : (
                            <span className='muted'>{row.kind}</span>
                        )}
                    </button>
                ))}
                {!workouts.length && <div className='empty'>No workouts yet.</div>}
                {archivedCount > 0 && (
                    <>
                        <button className='list__toggle' onClick={() => setShowArchived(!showArchived)}>
                            <Icon name={showArchived ? 'chevron-down' : 'chevron-right'} /> Archived ({archivedCount})
                        </button>
                        {showArchived && (
                            <>
                                <TeaInput
                                    placeholder='Search archived'
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                />
                                {archived.map((row) => (
                                    <button
                                        key={row.id}
                                        className={`list__item list__item--archived ${row.id === workout?.id ? 'list__item--on' : ''}`}
                                        onClick={() => setSelected(row.id)}
                                    >
                                        {row.name}
                                        <span className='muted'>v{row.version ?? 1}</span>
                                    </button>
                                ))}
                            </>
                        )}
                    </>
                )}
            </aside>

            {workout && view && (
                <section className='editor'>
                    {((workout.version ?? 1) > 1 || locked) && (
                        <p className='muted'>
                            Version {workout.version ?? 1}
                            {locked
                                ? ' · it was trained, so saving a change makes a new version and the old one stays for the stats'
                                : ''}
                        </p>
                    )}
                    {workout.archived && (
                        <p className='editor__archived'>
                            <span>
                                Archived: an old version, an import or put away by you. It is kept for the stats and
                                cannot be changed until it is unarchived.
                            </span>
                        </p>
                    )}
                    <fieldset className='editor__body' disabled={Boolean(workout.archived)}>
                        <div className='form form--row'>
                            <TeaInput
                                label='Name'
                                value={view.name}
                                onChange={(event) => edit({ name: event.target.value })}
                            />
                            <TeaSelect
                                label='Type'
                                value={view.kind}
                                options={KINDS}
                                onChange={(event) => edit({ kind: event.target.value as tKind })}
                            />
                            <TeaInput
                                label='Focus'
                                value={view.focus ?? ''}
                                onChange={(event) => edit({ focus: event.target.value })}
                            />
                            <TeaInput
                                label='Rest between sets (s)'
                                type='number'
                                min={0}
                                value={view.rest_seconds || ''}
                                onChange={(event) => edit({ rest_seconds: number(event.target.value) })}
                            />
                        </div>
                        <TeaTextarea
                            label='Notes'
                            rows={2}
                            value={view.notes ?? ''}
                            onChange={(event) => edit({ notes: event.target.value })}
                        />

                        <h2>
                            Warm-up{' '}
                            <span className='muted'>
                                exercises like the others, with the alternatives you pick from
                            </span>
                        </h2>
                        {workout.warmup && (
                            <p className='muted'>
                                Old note: “{workout.warmup}”{' '}
                                <button
                                    className='link'
                                    onClick={() => data.workouts.patch(workout.id, { warmup: '' })}
                                >
                                    Remove the note
                                </button>{' '}
                                once it is in the lines below.
                            </p>
                        )}
                        {renderGroup(warmupLines)}
                        <div className='editor__actions'>
                            <TeaButton disabled={!exercises.length} onClick={() => addLine(true)}>
                                Add warm-up
                            </TeaButton>
                        </div>

                        <h2>Exercises</h2>
                        {renderGroup(mainLines)}
                        <div className='editor__actions'>
                            <TeaButton disabled={!exercises.length} onClick={() => addLine(false)}>
                                Add exercise
                            </TeaButton>
                            {!exercises.length && <span className='muted'>Create an exercise first.</span>}
                        </div>
                    </fieldset>
                    <div className='editor__actions'>
                        {workout.archived ? (
                            <TeaButton
                                onClick={() => {
                                    data.workouts.patch(workout.id, { archived: false });
                                    data.success('Workout unarchived');
                                }}
                            >
                                Unarchive
                            </TeaButton>
                        ) : (
                            <TeaButton disabled={Boolean(draft)} onClick={() => void archive()}>
                                Archive
                            </TeaButton>
                        )}
                        <TeaButton disabled={Boolean(draft)} onClick={() => void duplicate()}>
                            Duplicate
                        </TeaButton>
                        <span className='grow' />
                        <TeaButton theme='danger' onClick={() => void remove()}>
                            Delete workout
                        </TeaButton>
                    </div>
                    {draft && <DraftBar onDiscard={() => drafts.drop(workout.id)} onSave={() => void save()} />}
                </section>
            )}
        </div>
    );
};
