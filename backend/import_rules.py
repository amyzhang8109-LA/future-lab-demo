import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ARCHIVE = HERE.parents[1] / 'NextStep_统一交接包/02_专家知识库/原始归档'

def build():
    archive = next(ARCHIVE.glob('*阶段存档*.md'))
    review = next(ARCHIVE.glob('CASE-003*V1.1.md'))
    review_lines = review.read_text().splitlines()
    records = {}
    case = None
    for number, line in enumerate(archive.read_text().splitlines(), 1):
        heading = re.match(r'### (CASE-00[1-4])', line)
        if heading:
            case = heading[1]
        item = re.match(r'- (RULE-[\w-]+)：(.+)', line)
        if not item:
            continue
        rule_id, body = item.groups()
        source, first, last, completeness = archive, number, number, 'confirmed_summary'
        if case == 'CASE-003':
            start = next(i for i, row in enumerate(review_lines) if row.startswith(f'### {rule_id}：'))
            end = next(i for i in range(start + 1, len(review_lines)) if review_lines[i].startswith('##'))
            source, first, last, completeness = review, start + 1, end, 'confirmed_clause'
            body = '\n'.join(review_lines[start + 1:end]).strip()
        records[rule_id] = dict(id=rule_id, case=case, text=body, version='V1.1',
                                status='confirmed', source=source.name, lines=[first, last],
                                completeness=completeness)
    expected = {'CASE-001':4, 'CASE-002':4, 'CASE-003':5, 'CASE-004':7}
    counts = {case: sum(row['case'] == case for row in records.values()) for case in expected}
    if counts != expected or len(records) != 20:
        raise ValueError(f'Unexpected rule inventory: {counts}')
    return records

if __name__ == '__main__':
    target = HERE / 'rules.private.json'
    staging = target.with_suffix('.tmp')
    staging.write_text(json.dumps(build(), ensure_ascii=False, indent=2))
    staging.replace(target)
    print('Imported 20 confirmed nodes')
