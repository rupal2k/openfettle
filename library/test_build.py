# Tests for the video library's Pages build (run: uv run --no-project --with pillow --with pytest pytest library -q)
import io, json, copy
from pathlib import Path
import pytest
from PIL import Image
import build

HERE = Path(__file__).parent
VIDEOS = json.loads((HERE / 'videos.json').read_text(encoding='utf8'))


def jpeg(_id):
    b = io.BytesIO(); Image.new('RGB', (320, 180), (40, 120, 90)).save(b, 'JPEG'); return b.getvalue()


def entry(**over):
    e = copy.deepcopy(VIDEOS[0]); e.update(over); return e


def test_valid_list_passes():
    assert build.validate(VIDEOS) == []


def test_rejects_unapproved():
    e = entry(); del e['approved']
    errs = build.validate([e])
    assert len(errs) == 1 and e['id'] in errs[0]


def test_rejects_duplicate_and_bad_ids():
    errs = build.validate([entry(), entry(), entry(id='abcdefghij'), entry(id='abc/def_hij')])
    assert any('duplicate' in m for m in errs)
    assert sum('id' in m for m in errs) >= 3


def test_rejects_unknown_section_and_bad_seconds():
    errs = build.validate([entry(id='aaaaaaaaaaa', section='dance'), entry(id='bbbbbbbbbbb', seconds=0)])
    assert any('section' in m for m in errs) and any('seconds' in m for m in errs)


def test_build_writes_catalogue(tmp_path):
    cat = build.build(HERE / 'videos.json', tmp_path, fetch_thumb=jpeg)
    data = json.loads((tmp_path / 'library.json').read_text(encoding='utf8'))
    assert data == cat and data['v'] == 1
    assert [s['id'] for s in data['sections']] == ['form', 'workouts', 'mobility', 'calm', 'food']
    assert len(data['videos']) == 26
    assert all('views' not in v for v in data['videos'])
    assert sorted(p.stem for p in (tmp_path / 'thumbs').glob('*.webp')) == sorted(v['id'] for v in VIDEOS)
    assert (tmp_path / 'index.html').read_text(encoding='utf8').count('https://www.youtube.com/watch?v=') == 26
