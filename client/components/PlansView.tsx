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
import { TeaAutocomplete, TeaButton, TeaInput, TeaTextarea, useConfirm } from '@teatype/components';

// Components
import { DraftBar } from '@/components/DraftBar';
import { Icon } from '@/components/Icon';

// Hooks
import { changedFields, createDrafts } from '@/hooks/useDraft';
import { useFlag, useParam, useSelected } from '@/hooks/useRoute';
import type { tData } from '@/hooks/useTickfit';

// Utility
import { ROMAN } from '@/tools/dates';

// Types
import type { iPlan, iPlanDay } from '@/types';

interface iState {
    days: iPlanDay[];
    plan: iPlan;
}

// The changes are what differs from the origin, so what changed elsewhere meanwhile (active, default) is not set back
interface iDraft extends iState {
    origin: iState;
}

const useDrafts = createDrafts<iDraft>();

// Days that are new in a draft are known by this until they are saved
let drafted = 0;

interface iPlansViewProps {
    data: tData;
}

/** The plans: up to seven days of a week, one workout each, put on the free days of a week with "Add a plan" in the calendar */
export const PlansView = ({ data }: iPlansViewProps) => {
    const confirm = useConfirm();
    const drafts = useDrafts();
    const [selected, setSelected] = useSelected();
    const [showArchived, setShowArchived] = useFlag('archived');
    const [showInactive, setShowInactive] = useFlag('inactive');
    const [search, setSearch] = useParam('q');

    const plans = [...data.planList].sort(
        (a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)) || a.name.localeCompare(b.name),
    );
    const activePlans = plans.filter((row) => row.active);
    const inactivePlans = plans.filter((row) => !row.active);
    // Put away: kept for the stats and for the weeks they were used in, shown read-only
    const archivedAll = data.plans.rows.filter((row) => row.archived);
    const archived = archivedAll
        .filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name));
    const plan = data.plans.rows.find((row) => row.id === selected) ?? data.defaultPlan ?? plans[0];
    const away = Boolean(plan?.archived);
    const isDefault = plan?.id === data.defaultPlan?.id;
    const savedDays = plan
        ? data.planDays.rows.filter((day) => day.plan === plan.id).sort((a, b) => a.position - b.position)
        : [];
    // What the editor shows: the unsaved changes, or what is saved
    const draft = plan ? drafts.get(plan.id) : undefined;
    const shown: iDraft | undefined = plan
        ? (draft ?? { days: savedDays, origin: { days: savedDays, plan }, plan })
        : undefined;
    const view = shown?.plan;
    const days = [...(shown?.days ?? [])].sort((a, b) => a.position - b.position);
    const workouts = [...data.workoutList].sort((a, b) => a.name.localeCompare(b.name));
    const options = workouts.map((workout) => ({ label: workout.name, value: workout.id }));
    // A day can still use a workout that was archived afterwards
    const optionsFor = (current: string) => {
        const archived = data.workoutById.get(current);
        return archived?.archived
            ? [{ label: `${archived.name} (archived)`, value: archived.id }, ...options]
            : options;
    };

    const create = () => {
        setSelected(data.plans.add({ active: false, name: 'New plan' }).id);
        data.success('Plan created');
    };

    // Nothing is saved before Save: a draft takes the changes
    const update = (apply: (current: iDraft) => iDraft) => {
        if (plan && shown) {
            drafts.set(plan.id, apply(shown));
        }
    };

    const addDay = () => {
        if (plan && workouts.length) {
            update((current) => ({
                ...current,
                days: [
                    ...current.days,
                    {
                        id: `new:${++drafted}`,
                        plan: plan.id,
                        position: (days[days.length - 1]?.position ?? -1) + 1,
                        workout: workouts[0].id,
                    },
                ],
            }));
        }
    };

    const editDay = (id: string, changes: Partial<iPlanDay>) =>
        update((current) => ({
            ...current,
            days: current.days.map((day) => (day.id === id ? { ...day, ...changes } : day)),
        }));

    const move = (index: number, delta: number) => {
        const other = days[index + delta];
        if (other) {
            const [here, there] = [days[index].position, other.position];
            update((current) => ({
                ...current,
                days: current.days.map((day) =>
                    day.id === days[index].id
                        ? { ...day, position: there }
                        : day.id === other.id
                          ? { ...day, position: here }
                          : day,
                ),
            }));
        }
    };

    const save = () => {
        if (!plan || !draft) {
            return;
        }
        const changes = changedFields(draft.origin.plan, draft.plan);
        if (Object.keys(changes).length) {
            data.plans.patch(plan.id, changes);
        }
        const kept = new Set(draft.days.map((day) => day.id));
        data.planDays.remove(draft.origin.days.filter((day) => !kept.has(day.id)).map((day) => day.id));
        draft.days.forEach((day) => {
            const before = draft.origin.days.find((old) => old.id === day.id);
            const delta = before ? changedFields(before, day) : {};
            if (Object.keys(delta).length) {
                data.planDays.patch(day.id, delta);
            }
        });
        const fresh = draft.days.filter((day) => !draft.origin.days.some((old) => old.id === day.id));
        if (fresh.length) {
            data.planDays.addMany(fresh.map(({ id: _id, ...day }) => day)); // eslint-disable-line @typescript-eslint/no-unused-vars
        }
        drafts.drop(plan.id);
        data.success('Plan saved');
    };

    const remove = async () => {
        if (!plan) {
            return;
        }
        const ok = await confirm({
            title: 'Delete plan',
            message: `Delete ${plan.name}? Days that are on the calendar already stay.`,
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (ok) {
            drafts.drop(plan.id);
            setSelected(null);
            data.removePlan(plan.id);
        }
    };

    return (
        <div className='page page--split'>
            <aside className='list'>
                <header className='page__head'>
                    <h1>Weekly plans</h1>
                    <TeaButton size='small' theme='filled' onClick={() => void create()}>
                        New
                    </TeaButton>
                </header>
                {activePlans.map((row) => (
                    <button
                        key={row.id}
                        className={`list__item ${row.id === plan?.id ? 'list__item--on' : ''}`}
                        onClick={() => setSelected(row.id)}
                    >
                        {row.name}
                        {drafts.has(row.id) ? (
                            <span className='badge badge--draft'>Unsaved</span>
                        ) : (
                            <span className='badge badge--done'>
                                {row.id === data.defaultPlan?.id ? 'Default' : 'Active'}
                            </span>
                        )}
                    </button>
                ))}
                {inactivePlans.length > 0 && (
                    <>
                        <button className='list__toggle' onClick={() => setShowInactive(!showInactive)}>
                            <Icon name={showInactive ? 'chevron-down' : 'chevron-right'} /> Inactive (
                            {inactivePlans.length})
                        </button>
                        {showInactive &&
                            inactivePlans.map((row) => (
                                <button
                                    key={row.id}
                                    className={`list__item list__item--off ${row.id === plan?.id ? 'list__item--on' : ''}`}
                                    onClick={() => setSelected(row.id)}
                                >
                                    {row.name}
                                    {drafts.has(row.id) && <span className='badge badge--draft'>Unsaved</span>}
                                </button>
                            ))}
                    </>
                )}
                {data.planDuplicates.length > 0 && (
                    <TeaButton size='small' onClick={data.removePlanDuplicates}>
                        Remove {data.planDuplicates.length} duplicate{data.planDuplicates.length === 1 ? '' : 's'}
                    </TeaButton>
                )}
                {!plans.length && <div className='empty'>No plans yet.</div>}
                {archivedAll.length > 0 && (
                    <>
                        <button className='list__toggle' onClick={() => setShowArchived(!showArchived)}>
                            <Icon name={showArchived ? 'chevron-down' : 'chevron-right'} /> Archived (
                            {archivedAll.length})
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
                                        className={`list__item list__item--off ${row.id === plan?.id ? 'list__item--on' : ''}`}
                                        onClick={() => setSelected(row.id)}
                                    >
                                        {row.name}
                                    </button>
                                ))}
                            </>
                        )}
                    </>
                )}
            </aside>

            {plan && view && (
                <section className='editor'>
                    {away && (
                        <p className='editor__archived'>
                            Archived: kept for the stats and cannot be changed or added to a week until it is
                            unarchived.
                        </p>
                    )}
                    <fieldset className='editor__body' disabled={away}>
                        <TeaInput
                            label='Name'
                            value={view.name}
                            onChange={(event) =>
                                update((current) => ({ ...current, plan: { ...current.plan, name: event.target.value } }))
                            }
                        />
                        <TeaTextarea
                            label='Notes'
                            rows={2}
                            value={view.notes ?? ''}
                            onChange={(event) =>
                                update((current) => ({ ...current, plan: { ...current.plan, notes: event.target.value } }))
                            }
                        />

                        <h2>
                            Days <span className='muted'>Monday, Tuesday, … in this order</span>
                        </h2>
                        {days.map((day, index) => (
                            <div key={day.id} className='slot__row'>
                                <span className='day__no'>Day {ROMAN[index] ?? index + 1}</span>
                                <TeaAutocomplete
                                    className='slot__exercise'
                                    value={day.workout}
                                    options={optionsFor(day.workout)}
                                    onChange={(workout) => editDay(day.id, { workout })}
                                />
                                <button
                                    className='mini'
                                    title='Up'
                                    disabled={index === 0}
                                    onClick={() => move(index, -1)}
                                >
                                    <Icon name='arrow-up' />
                                </button>
                                <button
                                    className='mini'
                                    title='Down'
                                    disabled={index === days.length - 1}
                                    onClick={() => move(index, 1)}
                                >
                                    <Icon name='arrow-down' />
                                </button>
                                <button
                                    className='mini'
                                    title='Remove'
                                    onClick={() =>
                                        update((current) => ({
                                            ...current,
                                            days: current.days.filter((row) => row.id !== day.id),
                                        }))
                                    }
                                >
                                    <Icon name='close' />
                                </button>
                            </div>
                        ))}
                        <div className='editor__actions'>
                            <TeaButton disabled={!workouts.length || days.length >= 7} onClick={addDay}>
                                Add day
                            </TeaButton>
                            {!workouts.length && <span className='muted'>Create a workout first.</span>}
                        </div>
                    </fieldset>

                    <div className='editor__actions'>
                        {!away && (
                            <>
                                <TeaButton
                                    theme={plan.active ? undefined : 'filled'}
                                    onClick={() => data.setActive(plan.id, !plan.active)}
                                >
                                    {plan.active ? 'Deactivate' : 'Activate'}
                                </TeaButton>
                                {plan.active && !isDefault && (
                                    <TeaButton onClick={() => data.setDefault(plan.id)}>Make default</TeaButton>
                                )}
                                <span className='muted'>
                                    {!plan.active
                                        ? 'Only active plans can be added to a week.'
                                        : isDefault
                                          ? 'Active, and offered first when adding a plan to a week.'
                                          : 'Active, can be added to a week.'}
                                </span>
                            </>
                        )}
                        <span className='grow' />
                        <TeaButton
                            onClick={() => {
                                data.archivePlan(plan.id, !away);
                                if (!away) {
                                    setSelected(null);
                                }
                            }}
                        >
                            {away ? 'Unarchive' : 'Archive'}
                        </TeaButton>
                        <TeaButton theme='danger' onClick={() => void remove()}>
                            Delete plan
                        </TeaButton>
                    </div>
                    {draft && <DraftBar onDiscard={() => drafts.drop(plan.id)} onSave={save} />}
                </section>
            )}
        </div>
    );
};
