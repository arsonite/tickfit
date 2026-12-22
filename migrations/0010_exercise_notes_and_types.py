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

# The comment of a day and the notes of an exercise are one thing now: the notes of the exercise, shown under the sets of every
# workout that has it. What the days commented so far (rack spot, seat height) is not lost: the latest comment of each exercise
# becomes its notes, unless it has notes already. The exercises also get a type (push, pull, legs, abs, cardio) where they had none,
# "core" is called "abs" now.

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

TYPES = {
    'push': (
        'Bench Press', 'Cable Crossover', 'Cable Flys (Mid Chest)', 'Cable Lateral Raises', 'Cable Triceps Pushdown (Bar)',
        'Cable Triceps Pushdown (Single Arm)', 'Cross-Body One Arm Tricep Pushdown', 'Dumbbell Chest Flys',
        'Dumbbell Overhead Extension', 'Dumbbell Triceps Kickbacks', 'Leaning Dumbbell Lateral Raises', 'Machine Chest Press',
        'Machine Lateral Raises', 'Machine Shoulder Press', 'Military Press', 'One-Arm Cable Overhead Extension',
        'Behind The Back Cable Lateral Raises',
    ),
    'pull': (
        'Assisted Dumbbell Bicep Curls', 'Bent-Over Bench Dumbbell Row', 'Cable Row', 'Chest-Supported Dumbbell Row',
        'Close-Grip Cable Row', 'Deadlifts', 'Dumbbell Bicep Curls (Non-Supinated)', 'Dumbbell Bicep Curls (Supinated)',
        'Dumbbell Reverse Wrist Curls', 'Dumbbell Wrist Curls', 'EZ-Bar Curls', 'EZ-Bar Preacher Curl', 'Hand Grip Training',
        'Mag-Grip Cable Row', 'Medium-Grip Cable Row', 'Medium-Grip Lat Pulldown', 'Partial Hammer Dumbbell Curls', 'Pull-Ups',
        'Reverse Butterflys', 'Reverse Dumbbell Flys', 'Seated Reverse Wrist Cable Curls', 'Seated Wrist Cable Curls',
        'Single Arm Row', 'Standing Behind The Back Wrist Curls', 'Standing Reverse Wrist Cable Curls',
        'Standing Wrist Cable Curls', 'Wide-Grip Lat Pulldown',
    ),
    'legs': (
        'Bodyweight Clamshells', 'Bulgarian Split Squat', 'Goblet Squat', 'Leg Extensions', 'Lying Hamstring Curls',
        'Romanian Deadlifts', 'Seated Calf Raises', 'Seated Hamstring Curls', 'Single-Leg Dumbbell Calf Raises',
    ),
    'abs': ('Cable Woodchopper', 'Copenhagen Side Plank', 'Leg Raises', 'Weighted Russian Twists'),
    'cardio': ('Treadmill',),
}
TYPE_OF = {name.casefold(): kind for kind, names in TYPES.items() for name in names}

class ExerciseNotesAndTypes(HSDBMigration):
    def migrate(self):
        try:
            exercises = self.table('Exercise')
        except KeyError:  # No row of it yet
            return

        typed = 0
        for row in exercises:
            if row.get('category') == 'core':
                row['category'] = 'abs'
            elif not row.get('category') and (row.get('name') or '').casefold() in TYPE_OF:
                row['category'] = TYPE_OF[row['name'].casefold()]
                typed += 1
        self.log(f'Exercise: {typed} typed, {sum(1 for row in exercises if not row.get("category"))} without a type')

        try:
            lines = {row['id']: row.get('exercise') for row in self.table('WorkoutExercise')}
            dates = {row['id']: row.get('date') or '' for row in self.table('Session')}
            entries = list(self.table('SessionExercise'))
        except KeyError:
            return
        latest = {}  # exercise -> (date, comment)
        for entry in entries:
            comment = (entry.get('notes') or '').strip()
            exercise = lines.get(entry.get('chosen') or entry.get('slot'))
            date = dates.get(entry.get('session'), '')
            if comment and exercise and (exercise not in latest or date >= latest[exercise][0]):
                latest[exercise] = (date, comment)
        carried = 0
        for row in exercises:
            if not (row.get('notes') or '').strip() and row['id'] in latest:
                row['notes'] = latest[row['id']][1]
                carried += 1
        self.log(f'Exercise: {carried} got the latest comment of a day as notes')
