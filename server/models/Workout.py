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

# Third-party imports
from teatype.db.hsdb.core import HSDBAttribute, HSDBModel

# A training day, e.g. "Full Body A1" or "Rest"
class Workout(HSDBModel):
    user_id = HSDBAttribute(str, required=True, description='The user the entry belongs to, set by the server (homepie user id)')
    rev          = HSDBAttribute(int, description='Save timestamp (ms) of the last write by a client, set by the sync')
    archived     = HSDBAttribute(bool, description='An older version, kept for the logs that were made with it')
    family       = HSDBAttribute(str, description='Id of the first version, all versions of a workout share it')
    focus        = HSDBAttribute(str, description='E.g. Upper Body')
    kind         = HSDBAttribute(str, required=True, description='strength, cardio or rest')
    name         = HSDBAttribute(str, required=True)
    notes        = HSDBAttribute(str)
    rest_seconds = HSDBAttribute(int, description='Pause between sets')
    version      = HSDBAttribute(int, description='1 for the first, a changed workout that was trained already becomes a new version')
    warmup       = HSDBAttribute(str, description='Old free text, a warm-up is lines of the workout with warmup set now')
