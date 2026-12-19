"""Exercise the real CLI in a temporary checkout without changing game tests."""
from pathlib import Path
import subprocess
import sys
import tempfile


runner = Path(__file__).with_name('reg011.py').resolve()
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    tests = root / 'tests'
    tests.mkdir()
    (tests / 'failed.py').write_text("print('controlled failure evidence')\nraise SystemExit(7)\n")
    (tests / 'passed.py').write_text("print('later success evidence')\n")

    def run(*scripts):
        return subprocess.run(
            [sys.executable, str(runner), '--original', '--output', 'evidence', *scripts],
            cwd=root, text=True, capture_output=True, check=False,
        )

    mixed = run('failed.py', 'passed.py')
    assert mixed.returncode == 1, mixed
    assert mixed.stdout.splitlines() == ['failed.py 7', 'passed.py 0'], mixed
    for name, expected in [('failed.py', 'controlled failure evidence'), ('passed.py', 'later success evidence')]:
        assert (root / 'evidence/current' / name / 'run.log').read_text().strip() == expected
    clean = run('passed.py')
    assert clean.returncode == 0, clean
    print(mixed.stdout, end='')
    print('PASS mixed run exited 1, both logs retained, all-pass run exited 0')
