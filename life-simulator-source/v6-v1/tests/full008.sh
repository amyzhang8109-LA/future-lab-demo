#!/usr/bin/env bash
set -eu
d=../audit/v6-d05-01-008
python tests/map008.py >$d/audit.log
node tests/008.js 110 >$d/E.log
node tests/project008.js T031 T041 T053 T062 T082 L003 L004 L010 >$d/projects.log
for pair in 'drill C-drill' 'mentor mentor' 'lesson lessons' 'special recovery' 'evidence proofs';do
 set -- $pair
 node tests/$1'008.js' >$d/$2.log
done
python -u tests/tabs008.py >$d/tabs.log
python -u tests/browser008.py >$d/ui.log
