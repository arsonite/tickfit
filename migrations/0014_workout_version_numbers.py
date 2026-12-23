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

# Making a new version of a workout numbered it one above the workout it came from, which is a number that an imported
# version of the same family could have already (two "v2"). The versions of a family are numbered again, oldest first.

# Standard library imports
import time

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

class NumberWorkoutVersions(HSDBMigration):
    def migrate(self):
        try:
            workouts = self.table('Workout')
        except KeyError:  # No row of it yet
            return
        families = {}
        for row in workouts:
            families.setdefault(row.get('family') or row['id'], []).append(row)
        now = int(time.time() * 1000)
        changed = 0
        for rows in families.values():
            versions = [row.get('version') or 1 for row in rows]
            if len(set(versions)) == len(versions):
                continue
            for number, row in enumerate(sorted(rows, key=lambda row: (row.get('version') or 1, row.get('created_at') or '')), start=1):
                if row.get('version') != number:
                    row['version'] = number
                    row['rev'] = now
                    changed += 1
        self.log(f'Workout: {changed} versions got a new number')
