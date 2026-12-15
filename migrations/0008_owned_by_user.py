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


# Every entry of tickfit belongs to a user now (user_id), and a request only reaches the entries of its own user. Everything that
# exists so far belongs to the one user who had the app before: the legacy owner of homepie (see legacy_owner_id). The
# migration stops, and nothing is changed, if there is none, no entry is ever tagged with a guess.

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration
from teatype.db.hsdb.tenancy import legacy_owner_id

MODELS = ['Exercise', 'Plan', 'PlanDay', 'Session', 'SessionExercise', 'SetLog', 'Workout', 'WorkoutExercise']

class OwnedByUser(HSDBMigration):
    def migrate(self):
        tables = []
        for name in MODELS:
            try:
                tables.append(self.table(name))
            except KeyError: # No row of it yet
                continue
        if not any(len(table) for table in tables):
            return # A new database, its entries get their owner when they are created
        owner = legacy_owner_id()
        for table in tables:
            table.add_field('user_id', owner)
            self.log(f'{table.folder}: {len(table)} rows belong to {owner}')
