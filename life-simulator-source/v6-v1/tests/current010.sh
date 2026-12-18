#!/bin/bash
set -eu
d=../audit/v6-d05-01-010/phase2
python tests/reg010.py A009.js learn009.js people009.js trade009.js D009.js audit009.py tabs009.py legacy009.py ordinary009.py browser009.py select009.py >$d/current.log
if grep -v ' 0$' $d/current.log;then exit 1;fi
for pair in 'learn009.js B1' 'people009.js B2' 'trade009.js B3' 'D009.js D' 'ordinary009.py ordinary';do
 set -- $pair;cp "$d/current/$1/run.log" "$d/current/$2.log"
done
sed -e 's@v6-d05-01-009@v6-d05-01-010/phase2/current@' -e "s@old=d.with_name@old=d.parents[2].joinpath@" tests/status009.py | python >$d/current/status.log
for pair in 'browser009.py C-final' 'tabs009.py tabs' 'select009.py select';do
 set -- $pair;cp "$d/current/$1/run.log" "$d/current/$2.log"
done
