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

# A phone that had an older version of the app pulled the exercises of 0012 without the areas (it did not know the field) and,
# once updated, sent them back as its own edit, which emptied the areas on the server. The areas that are empty are filled
# again from the names (the ones that were typed in since stay), with a new rev so every device pulls them.

# Standard library imports
import importlib.util
import time
from pathlib import Path

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

# The names are in 0012, its file name does not allow a normal import
_spec = importlib.util.spec_from_file_location('exercise_areas', Path(__file__).with_name('0012_exercise_areas.py'))
_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_module)
AREAS = _module.AREAS
del _module, _spec

class FillExerciseAreasAgain(HSDBMigration):
    def migrate(self):
        try:
            exercises = self.table('Exercise')
        except KeyError:  # No row of it yet
            return
        now = int(time.time() * 1000)
        filled = 0
        for row in exercises:
            areas = AREAS.get((row.get('name') or '').casefold())
            if areas and not row.get('areas'):
                row['areas'] = areas
                row['rev'] = now
                filled += 1
        self.log(f'Exercise: {filled} got their areas again')
