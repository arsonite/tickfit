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

# An exercise has areas: the muscles it works, main one first, one text with commas ("chest, triceps, front delts"). The
# existing exercises get theirs by name, an exercise that has some already keeps them. They get a new rev too, or a device
# that synced before would not pull them.

# Standard library imports
import time

# Third-party imports
from teatype.db.hsdb.core import HSDBMigration

AREAS = {
    '45° Leg Press': 'quads, glutes, hamstrings',
    'Abductor Machine': 'abductors, glutes',
    'Adductor Machine': 'adductors',
    'Assisted Dumbbell Bicep Curls': 'biceps',
    'Barbell Back Squat': 'quads, glutes, hamstrings',
    'Barbell Row (Overhand)': 'lats, upper back, rear delts, biceps',
    'Behind The Back Cable Lateral Raises': 'side delts',
    'Bench Press': 'chest, triceps, front delts',
    'Bent-Over Bench Dumbbell Row': 'lats, upper back, biceps',
    'Bodyweight Clamshells': 'abductors, glutes',
    'Bulgarian Split Squat': 'quads, glutes, hamstrings',
    'Cable Crossover': 'chest',
    'Cable Flys (Mid Chest)': 'chest',
    'Cable Lateral Raises': 'side delts',
    'Cable Row': 'lats, upper back, biceps',
    'Cable Triceps Pushdown': 'triceps',
    'Cable Triceps Pushdown (Bar)': 'triceps',
    'Cable Triceps Pushdown (Single Arm)': 'triceps',
    'Cable Woodchopper': 'obliques, abs',
    'Chest-Supported Dumbbell Row': 'upper back, lats, rear delts',
    'Close-Grip Cable Row': 'lats, upper back, biceps',
    'Copenhagen Side Plank': 'adductors, obliques',
    'Cross-Body One Arm Tricep Pushdown': 'triceps',
    'Cycling': 'quads, glutes, hamstrings, calves',
    'Deadlifts': 'glutes, hamstrings, lower back, traps',
    'Dumbbell Bicep Curls (Non-Supinated)': 'biceps, forearms',
    'Dumbbell Bicep Curls (Supinated)': 'biceps',
    'Dumbbell Chest Flys': 'chest',
    'Dumbbell Chest Press': 'chest, triceps, front delts',
    'Dumbbell Lateral Raises': 'side delts',
    'Dumbbell Overhead Extension': 'triceps',
    'Dumbbell Preacher Curl': 'biceps',
    'Dumbbell Reverse Wrist Curls': 'forearms',
    'Dumbbell Shoulder Press': 'front delts, side delts, triceps',
    'Dumbbell Shrugs': 'traps',
    'Dumbbell Triceps Kickbacks': 'triceps',
    'Dumbbell Wrist Curls': 'forearms',
    'EZ-Bar Curls': 'biceps',
    'EZ-Bar Preacher Curl': 'biceps',
    'Face Pulls': 'rear delts, upper back',
    'Forward-Leaning Seated Hamstring Curls': 'hamstrings',
    'Frontal Cable Lateral Raises': 'front delts, side delts',
    'Frontal Planks': 'abs',
    'Full Hammer Dumbbell Curls': 'biceps, forearms',
    'Goblet Squat': 'quads, glutes',
    'Hand Grip Training': 'forearms',
    'Incline Dumbbell Curls': 'biceps',
    'Incline Treadmill (15°)': 'glutes, hamstrings, calves, quads',
    'Jogging': 'quads, hamstrings, calves',
    'Jump Rope': 'calves',
    'Kegel Exercises': 'pelvic floor',
    'Leaning Dumbbell Lateral Raises': 'side delts',
    'Leg Extensions': 'quads',
    'Leg Raises': 'abs',
    'Lying Hamstring Curls': 'hamstrings',
    'Machine Chest Press': 'chest, triceps, front delts',
    'Machine Lateral Raises': 'side delts',
    'Machine Shoulder Press': 'front delts, side delts, triceps',
    'Mag-Grip Cable Row': 'lats, upper back, biceps',
    'Mag-Grip Lat Pulldown': 'lats, biceps, upper back',
    'Medium-Grip Cable Row': 'lats, upper back, biceps',
    'Medium-Grip Lat Pulldown': 'lats, biceps, upper back',
    'Military Press': 'front delts, side delts, triceps',
    'One-Arm Cable Overhead Extension': 'triceps',
    'Overhead Triceps Cable Extension': 'triceps',
    'Partial Hammer Dumbbell Curls': 'biceps, forearms',
    'Pec-Deck': 'chest',
    'Pull-Ups': 'lats, biceps, upper back',
    'Push-Ups': 'chest, triceps, front delts',
    'Reverse Butterflys': 'rear delts, upper back',
    'Reverse Dumbbell Flys': 'rear delts, upper back',
    'Romanian Deadlifts': 'hamstrings, glutes, lower back',
    'Rower': 'full body',
    'Seated Calf Raises': 'calves',
    'Seated Hamstring Curls': 'hamstrings',
    'Seated Reverse Wrist Cable Curls': 'forearms',
    'Seated Wrist Cable Curls': 'forearms',
    'Single Arm Row': 'lats, upper back, biceps',
    'Single-Leg Dumbbell Calf Raises': 'calves',
    'Stairmaster': 'glutes, quads, calves',
    'Standing Behind The Back Wrist Curls': 'forearms',
    'Standing Calf Raises': 'calves',
    'Standing Reverse Wrist Cable Curls': 'forearms',
    'Standing Wrist Cable Curls': 'forearms',
    'Swimming': 'full body',
    'Treadmill': 'quads, hamstrings, calves',
    'V-Grip Cable Row': 'lats, upper back, biceps',
    'Weighted Russian Twists': 'obliques, abs',
    'Wide-Grip Lat Pulldown': 'lats, biceps, upper back',
}
AREAS = {name.casefold(): areas for name, areas in AREAS.items()}

class ExerciseAreas(HSDBMigration):
    def migrate(self):
        try:
            exercises = self.table('Exercise')
        except KeyError:  # No row of it yet
            return
        exercises.add_field('areas', '')
        filled = 0
        now = int(time.time() * 1000)
        for row in exercises:
            areas = AREAS.get((row.get('name') or '').casefold())
            if areas and not row.get('areas'):
                row['areas'] = areas
                row['rev'] = now
                filled += 1
        missing = [row.get('name') for row in exercises if not row.get('areas')]
        self.log(f'Exercise: {filled} got areas, {len(missing)} without: {", ".join(missing)}')
