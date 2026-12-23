# Copyright (C) 2024-2026 Burak Günaydin
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, version 3 of the License.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.

# A day that was opened got as many sets as the last time the exercise was trained when that were more than the workout
# says. Days that are not started and have blank sets beyond the number of the workout lose those sets.

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

class TrimUnusedSets(HSDBMigration):
    def migrate(self):
        try:
            sessions = self.table('Session')
            entries = self.table('SessionExercise')
            slots = self.table('WorkoutExercise')
            sets = self.table('SetLog')
        except KeyError:  # No row of one of them yet
            return
        open_days = {row['id'] for row in sessions if row.get('status') == 'planned' and not row.get('started_at')}
        wanted = {row['id']: row.get('sets') or 0 for row in slots}
        lines = {row['id']: row for row in entries if row.get('session') in open_days}
        own = {}
        for row in sets:
            if row.get('session_exercise') in lines and not row.get('disabled'):
                own.setdefault(row['session_exercise'], []).append(row)
        removed = 0
        for line, rows in own.items():
            count = wanted.get(lines[line].get('slot'), 0)
            rows.sort(key=lambda row: row.get('position') or 0)
            while count and len(rows) > count:
                last = rows[-1]
                if last.get('done') or last.get('started_at') or last.get('value') or last.get('seconds') or last.get('distance'):
                    break
                sets.delete(last['id'])
                rows.pop()
                removed += 1
        self.log(f'SetLog: {removed} blank sets beyond the number of the workout removed')
