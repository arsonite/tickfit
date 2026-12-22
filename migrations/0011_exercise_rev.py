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

# The sync of the app pulls a row only when its rev is newer than the one the device knows, a migration that changes rows
# without a new rev (0010 gave the exercises types and notes) is not seen by a device that synced before. All exercises get
# a new rev, so every device pulls them once.

# Standard library imports
import time

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

class BumpExerciseRev(HSDBMigration):
    def migrate(self):
        try:
            exercises = self.table('Exercise')
        except KeyError:  # No row of it yet
            return
        now = int(time.time() * 1000)
        for row in exercises:
            row['rev'] = now
        self.log(f'Exercise: {len(exercises)} rows got a new rev')
