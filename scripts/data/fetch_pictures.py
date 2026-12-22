#!/usr/bin/env python3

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

"""
Gives the exercises without a picture one: the photo of the start position from the free-exercise-db (github.com/yuhonas/free-exercise-db,
public domain, the same style for all). pictures.json says which entry of it an exercise gets, an exercise that already has a
picture is never touched. The picture goes into the exercise like a picture added in the app, HSDB stores it as a raw file.

    fetch_pictures.py [--dry-run] [--url http://127.0.0.1:8767] [--force]    --force replaces pictures that are there as well
"""

# System imports
import argparse
import base64
import json
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

from common import HERE, Api, DEFAULT_URL, now_ms

SOURCE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main'
CACHE = Path(tempfile.gettempdir()) / 'tickfit-pictures'
MAPPING = HERE / 'pictures.json'


def download(path: str) -> bytes:
    """A file of the database, kept in the temp folder so a second run does not ask again."""
    target = CACHE / path.replace('/', '__')
    if not target.exists():
        try:
            with urllib.request.urlopen(f'{SOURCE}/{path}', timeout=60) as response:
                CACHE.mkdir(parents=True, exist_ok=True)
                target.write_bytes(response.read())
        except urllib.error.URLError as error:
            raise SystemExit(f'{path}: {error}')
    return target.read_bytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--url', default=DEFAULT_URL)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()

    mapping = {key.casefold(): value for key, value in json.loads(MAPPING.read_text('utf-8')).items() if not key.startswith('_')}
    entries = {entry['name']: entry for entry in json.loads(download('dist/exercises.json'))}
    api = Api(args.url, args.dry_run)

    added, unmapped, failed = 0, [], []
    for row in api.all('Exercise'):
        if row.get('image') and not args.force:
            continue
        name = mapping.get(row['name'].casefold())
        if not name:
            unmapped.append(row['name'])
            continue
        entry = entries.get(name)
        if not entry or not entry.get('images'):
            failed.append(f'{row["name"]} ({name})')
            continue
        data = download(f'exercises/{entry["images"][0]}')
        if not args.dry_run:
            api.patch('Exercise', row['id'], {'image': f'data:image/jpeg;base64,{base64.b64encode(data).decode()}', 'rev': now_ms()})
        print(f'+ {row["name"]}: {name}')
        added += 1
    print(f'{added} pictures added')
    if unmapped:
        print(f'No picture chosen for {len(unmapped)}, add them to pictures.json or in the app: {", ".join(sorted(set(unmapped)))}')
    if failed:
        print(f'Not found in the database: {", ".join(failed)}')


if __name__ == '__main__':
    main()
