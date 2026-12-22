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
import { TeaButton } from '@teatype/components';

interface iDraftBarProps {
    onDiscard: () => void;
    onSave: () => void;
}

/** Sticks to the bottom of an editor while it has changes that are not saved */
export const DraftBar = ({ onDiscard, onSave }: iDraftBarProps) => (
    <div className='draftbar'>
        <span>Unsaved changes</span>
        <TeaButton onClick={onDiscard}>Discard</TeaButton>
        <TeaButton theme='filled' onClick={onSave}>
            Save
        </TeaButton>
    </div>
);
