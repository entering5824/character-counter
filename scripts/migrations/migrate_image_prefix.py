#!/usr/bin/env python3
"""Interactive MongoDB image prefix migration. Does not access Supabase."""
from __future__ import annotations

import hashlib
import os
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

ENV = Path(__file__).resolve().parents[2] / '.env'
BACKUPS = Path.home() / '.character-counter-image-migration' / 'prefix-backups'
GAMES = ('hsr', 'zzz', 'ww')  # GI đã migration; tuyệt đối không ghi GI.
ALIASES = {
    'genshin-impact': 'gi', 'gi': 'gi',
    'honkai-star-rail': 'hsr', 'hsr': 'hsr',
    'zenless-zone-zero': 'zzz', 'zzz': 'zzz',
    'wuthering-waves': 'ww', 'wuwa': 'ww', 'ww': 'ww',
}
FIELDS = ('imagePath', 'signatureWeapon.imagePath')
EQUIPMENT_FOLDERS = {
    'weapons', 'weapon', 'light-cones', 'light-cone', 'lightcones', 'lightcone',
    'w-engines', 'w-engine', 'wengines', 'wengine', 'w_engines', 'w_engine',
    'light_cones', 'light_cone',
}


def get_field(doc, field):
    for key in field.split('.'):
        if not isinstance(doc, dict) or key not in doc:
            return None
        doc = doc[key]
    return doc


def convert(path, game, rename_equipment=True):
    """Return (new path, status). Unknown formats are never guessed."""
    if game not in GAMES:
        return path, 'excluded'
    if not isinstance(path, str) or not path:
        return path, 'missing'
    # Only accept relative object paths, optionally starting with '/'.
    if '://' in path or any(c in path for c in ('\\', '?', '#', '\x00')):
        return path, 'unknown'
    parts = path.removeprefix('/').split('/')
    if any(p in ('', '.', '..') for p in parts):
        return path, 'unknown'
    if parts[:2] == ['assets', 'games'] and len(parts) >= 5:
        root, tail = parts[2], parts[3:]
    elif len(parts) >= 3 and parts[0] in ALIASES:
        root, tail = parts[0], parts[1:]
    else:
        return path, 'unknown'
    if ALIASES.get(root) != game:
        return path, 'wrong_game'
    if rename_equipment and tail[0].lower() in EQUIPMENT_FOLDERS:
        tail = ['equipment', *tail[1:]]
    new = '/'.join([game, *tail])
    return new, 'same' if new == path else 'change'


def plan(coll, selected, rename_equipment=True):
    rows, entries = [], []
    query = {'game': {'$in': [g for g in selected if g in GAMES]}}
    projection = {'game': 1, 'slug': 1, 'imagePath': 1, 'signatureWeapon.imagePath': 1}
    for doc in coll.find(query, projection).sort([('game', 1), ('slug', 1)]):
        changes = {}
        for field in FIELDS:
            old = get_field(doc, field)
            new, status = convert(old, doc['game'], rename_equipment and field == 'signatureWeapon.imagePath')
            rows.append((doc['game'], doc.get('slug', '?'), field, old, new, status))
            if status == 'change':
                changes[field] = {'old': old, 'new': new}
        if changes:
            entries.append({'id': doc['_id'], 'game': doc['game'], 'changes': changes})
    return rows, entries


def main():
    try:
        from bson import json_util
        from dotenv import dotenv_values
        from pymongo import MongoClient
        from rich.console import Console
        from rich.table import Table
        from rich.prompt import Prompt
        from rich.text import Text
    except ImportError:
        print('Cai thu vien: py -m pip install pymongo python-dotenv rich')
        return

    console = Console()
    if not ENV.is_file():
        console.print('[red]Không tìm thấy .env ở thư mục gốc dự án.[/]')
        return
    env = dotenv_values(ENV, interpolate=False)
    uri, db_name = env.get('MONGODB_URI'), env.get('MONGODB_DB')
    if not uri or not db_name:
        console.print('[red]Thiếu MONGODB_URI hoặc MONGODB_DB trong .env.[/]')
        return
    # Bind backup to Mongo host(s) and database, without storing credentials.
    scheme, sep, rest = uri.partition('://')
    if not sep or scheme not in ('mongodb', 'mongodb+srv'):
        console.print('[red]MONGODB_URI không hợp lệ.[/]')
        return
    hosts = rest.rsplit('@', 1)[-1].split('/', 1)[0].split('?', 1)[0].lower()
    target = hashlib.sha256(f'{scheme}://{hosts}/{db_name}'.encode()).hexdigest()
    try:
        client = MongoClient(uri, serverSelectionTimeoutMS=8000)
        client.admin.command('ping')
        coll = client[db_name]['characters']
        if 'characters' not in client[db_name].list_collection_names():
            raise RuntimeError('collection missing')
    except Exception as exc:
        console.print(f'[red]Không thể kết nối hoặc xác nhận collection characters ({type(exc).__name__}).[/]')
        return

    def show(rows, full=False):
        table = Table(title='Kết quả đổi prefix')
        for col in ('Game', 'Giữ nguyên', 'Cần đổi', 'Thiếu', 'Không nhận diện'):
            table.add_column(col)
        for g in GAMES:
            c = Counter(r[5] for r in rows if r[0] == g)
            table.add_row(g.upper(), str(c['same']), str(c['change']), str(c['missing']), str(c['unknown'] + c['wrong_game']))
        console.print(table)
        if full:
            table = Table(title='Preview (không ghi MongoDB)', show_lines=True)
            for col in ('Game / slug', 'Field', 'Trước', 'Sau / trạng thái'):
                table.add_column(col, overflow='fold')
            for game, slug, field, old, new, status in rows:
                if status == 'same':
                    continue
                def safe(value):
                    if not isinstance(value, str):
                        return '(trống hoặc không phải chuỗi)'
                    if '://' in value or '?' in value or '#' in value:
                        return '(URL hoặc path không hỗ trợ; đã ẩn)'
                    return value
                table.add_row(Text(f'{game}/{slug}'), Text(field), Text(safe(old)), Text(safe(new) if status == 'change' else status))
            console.print(table)

    def transaction(entries, rollback=False):
        # Atomic: no standalone fallback or partial writes on failure.
        if any(e.get('game') not in GAMES for e in entries):
            raise ValueError('GI or unsupported game excluded')
        def write(session):
            count = 0
            for e in entries:
                query = {'_id': e['id'], 'game': e['game']}
                values = {}
                for field, change in e['changes'].items():
                    query[field] = change['new' if rollback else 'old']
                    values[field] = change['old' if rollback else 'new']
                result = coll.update_one(query, {'$set': values}, session=session)
                if result.matched_count != 1:
                    raise RuntimeError('Path changed since preview / backup')
                count += result.modified_count
            return count
        with client.start_session() as session:
            return session.with_transaction(write)

    def apply(selected, rename):
        rows, entries = plan(coll, selected, rename)
        show(rows, full=True)
        if not entries:
            console.print('[yellow]Không có đường dẫn cần đổi.[/]')
            return
        fields = sum(len(e['changes']) for e in entries)
        console.print(f'[yellow]Sẽ đổi {fields} trường trên {len(entries)} document. Không kiểm tra ảnh trên Storage.[/]')
        console.print('[yellow]Chỉ tiếp tục nếu ảnh của game đã sẵn sàng và app dùng đúng bucket/path mới.[/]')
        if Prompt.ask('Nhập APPLY để xác nhận', default='CANCEL') != 'APPLY':
            return
        BACKUPS.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        path = BACKUPS / f'{stamp}-{uuid4().hex[:8]}.json'
        data = {'version': 1, 'target': target, 'database': db_name, 'entries': entries}
        # Save the exact old paths and BSON IDs before any write.
        with path.open('x', encoding='utf-8') as f:
            f.write(json_util.dumps(data, indent=2))
            f.flush()
            os.fsync(f.fileno())
        console.print('Backup: ', Text(str(path)))
        try:
            changed = transaction(entries)
            console.print(f'[green]Đã cập nhật {changed} document.[/]')
        except Exception as exc:
            console.print(f'[red]Transaction không được xác nhận thành công ({type(exc).__name__}). Không tự retry ngoài driver. Kiểm tra lại trước khi chạy tiếp; backup được giữ nguyên.[/]')

    def rollback():
        files = sorted(BACKUPS.glob('*.json'), reverse=True)
        if not files:
            console.print('[yellow]Chưa có backup prefix.[/]')
            return
        for i, path in enumerate(files, 1):
            console.print(f'{i}. {path.name}')
        choice = Prompt.ask('Chọn backup (0 = hủy)', choices=['0', *map(str, range(1, len(files)+1))], default='0')
        if choice == '0':
            return
        data = json_util.loads(files[int(choice)-1].read_text(encoding='utf-8'))
        if data.get('version') != 1 or data.get('target') != target or data.get('database') != db_name:
            raise ValueError('Wrong backup target')
        entries = data['entries']
        if any(e.get('game') not in GAMES for e in entries):
            console.print('[red]Backup chứa GI hoặc game ngoài phạm vi. Từ chối rollback để bảo vệ GI.[/]')
            return
        seen = set()
        for e in entries:
            if e['id'] in seen or e['game'] not in GAMES or not e['changes'] or not set(e['changes']) <= set(FIELDS):
                raise ValueError('Invalid backup')
            seen.add(e['id'])
            for change in e['changes'].values():
                old, new = change['old'], change['new']
                if not isinstance(old, str) or not isinstance(new, str) or old == new or new not in (convert(old, e['game'], False)[0], convert(old, e['game'], True)[0]):
                    raise ValueError('Invalid path mapping')
        console.print(f'Khôi phục {len(entries)} document. Chỉ thực hiện nếu tất cả path hiện tại vẫn khớp backup.')
        if Prompt.ask('Nhập ROLLBACK để xác nhận', default='CANCEL') == 'ROLLBACK':
            changed = transaction(entries, rollback=True)
            console.print(f'[green]Đã khôi phục {changed} document.[/]')

    selected = GAMES
    rename = True
    try:
        while True:
            console.rule('[bold cyan]CHARACTER COUNTER — PREFIX MIGRATION')
            console.print('Database: ', Text(db_name), ' | Scope: ' + ', '.join(selected).upper())
            console.print('[yellow]GI: bỏ qua hoàn toàn. Thư mục thiết bị: luôn đổi thành equipment.[/]')
            console.print('1. Thống kê\n2. Preview tất cả path cần đổi\n3. Chọn game / tất cả\n4. Xem quy tắc chuyển đổi\n5. APPLY cập nhật MongoDB\n6. ROLLBACK từ backup\n0. Thoát')
            action = Prompt.ask('Chọn', choices=list('1234560'), default='1')
            try:
                if action == '0':
                    break
                if action in ('1', '2'):
                    rows, _ = plan(coll, selected, rename)
                    show(rows, full=action == '2')
                elif action == '3':
                    game = Prompt.ask('Game', choices=['all', *GAMES], default='all')
                    selected = GAMES if game == 'all' else (game,)
                elif action == '4':
                    console.print('HSR: light-cones → equipment | ZZZ: w-engines → equipment | WW: weapons → equipment. Giữ nguyên tên file và phần mở rộng. GI không được sửa.')
                elif action == '5':
                    apply(selected, rename)
                elif action == '6':
                    rollback()
            except Exception as exc:
                console.print(f'[red]Thao tác thất bại ({type(exc).__name__}). Kiểm tra cấu hình, trạng thái path hoặc transaction support. Không hiển thị lỗi gốc để tránh lộ credentials.[/]')
    except (KeyboardInterrupt, EOFError):
        console.print('\nĐã thoát.')
    finally:
        client.close()


if __name__ == '__main__':
    main()
