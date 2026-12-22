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

# A seeding that ran twice left every exercise twice (same name of the same user, any case). The one that the workouts use
# most (then the oldest) is kept and gets what the others have and it lacks: a count (reps, time, distance), the weight, a
# category, notes, a picture. The lines of the workouts that used a copy use the kept one, then the copies are deleted.

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

class MergeDuplicateExercises(HSDBMigration):
    def migrate(self):
        try:
            exercises = self.table('Exercise')
        except KeyError: # No row of it yet
            return
        try:
            lines = self.table('WorkoutExercise')
        except KeyError:
            lines = []

        used = {}
        for line in lines:
            used[line.get('exercise')] = used.get(line.get('exercise'), 0) + 1

        groups = {}
        for row in exercises:
            groups.setdefault((row.get('user_id'), (row.get('name') or '').strip().casefold()), []).append(row)

        merged = 0
        for group in groups.values():
            if len(group) < 2:
                continue
            group.sort(key=lambda row: (-used.get(row['id'], 0), row.get('created_at') or '', row['id']))
            keep, copies = group[0], group[1:]
            for copy in copies:
                self._complete(keep, copy)
            gone = {copy['id'] for copy in copies}
            for line in lines:
                if line.get('exercise') in gone:
                    line['exercise'] = keep['id']
            for copy in copies:
                exercises.delete(copy['id'])
                merged += 1
            self.log(f'{keep.get("name")}: {len(copies)} copies merged')
        self.log(f'Exercise: {merged} duplicates removed, {len(exercises)} left')

    @staticmethod
    def _complete(keep: dict, other: dict) -> None:
        """Adds to keep what other has and keep lacks, nothing that keep has is changed."""
        if other.get('unit') == 'reps':
            keep['unit'] = 'reps'
        for flag, unit, fallback in (('timed', 'time_unit', 'seconds'), ('distanced', 'distance_unit', 'km')):
            if other.get(flag) and not keep.get(flag):
                keep[flag] = True
                keep[unit] = other.get(unit) or fallback
        if other.get('weighted'):
            keep['weighted'] = True
        for field in ('category', 'notes', 'image'):
            if not keep.get(field) and other.get(field):
                keep[field] = other[field]
