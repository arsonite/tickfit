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

// Components
import { Icon } from '@/components/Icon';

interface iNoteProps {
    label: string;
    onSave: (value: string) => void;
    placeholder: string;
    value: string;
}

/** A note as text with a pen: it becomes a field on tap and is saved when the field is left or Enter is pressed */
export const Note = ({ label, onSave, placeholder, value }: iNoteProps) => {
    const [draft, setDraft] = useState<string | null>(null);

    const save = () => {
        if (draft !== null && draft.trim() !== value) {
            onSave(draft.trim());
        }
        setDraft(null);
    };

    if (draft !== null) {
        return (
            <input
                autoFocus
                className='note__input'
                aria-label={label}
                placeholder={placeholder}
                value={draft}
                onBlur={save}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.currentTarget.blur();
                    } else if (event.key === 'Escape') {
                        setDraft(null);
                    }
                }}
            />
        );
    }

    return (
        <button className='note' title={label} onClick={() => setDraft(value)}>
            <span className={value ? 'note__text' : 'note__text note__text--empty'}>{value || placeholder}</span>
            <Icon name='pen' />
        </button>
    );
};
