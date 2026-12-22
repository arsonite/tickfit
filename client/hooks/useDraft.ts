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

// React
import { useState } from 'react';

/**
 * Unsaved changes of an editor, one draft per id. They are kept while the page stays open, so leaving an editor for another
 * one does not lose them, and nothing reaches the data before the draft is saved.
 */
export const createDrafts = <T,>() => {
    const drafts = new Map<string, T>();

    return () => {
        const [, refresh] = useState(0);

        return {
            drop: (id: string) => {
                drafts.delete(id);
                refresh((count) => count + 1);
            },
            get: (id: string) => drafts.get(id),
            has: (id: string) => drafts.has(id),
            set: (id: string, draft: T) => {
                drafts.set(id, draft);
                refresh((count) => count + 1);
            },
        };
    };
};

/** The fields of `after` that differ from `before` */
export const changedFields = <T extends object>(before: T, after: T): Partial<T> =>
    Object.fromEntries(
        (Object.keys(after) as (keyof T)[])
            .filter((key) => before[key] !== after[key])
            .map((key) => [key, after[key]]),
    ) as Partial<T>;
