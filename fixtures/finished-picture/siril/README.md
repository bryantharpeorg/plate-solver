# Captures of the picture engine (Siril 1.4.5)

What Siril 1.4.5 (the Flathub build, Linux x86-64) printed for recipe `r1` and for the ways a call
can end. Recorded 2026-12-16 (UTC). One folder a case: `script.ssf` (the script as run),
`stdout.txt` (scrubbed, below) and `exit-code.txt`. `captures.json` lists every case with its
status and the numbers a test compares the reader against. No FITS and no picture is here.

## The cases

| Case | From | Status | What it is |
|---|---|---|---|
| `check-ok` | new | 0 | The three fixed first commands |
| `finish-ok` | new | 0 | The rule's script on a real stack of 4,944 x 3,284 (201 subs of 5 s), measured area 296, 248, 4,368 x 2,896 |
| `finish-small-ok` | new | 0 | The rule's script on a 384 x 256 piece of that stack (cut at 1,440, 688), measured area 8, 8, 368 x 240 |
| `finish-small-picked` | new | 0 | The same piece: box 168, 112, 192 x 128, fall-off `none`, strength 400, sky 0.10, colour 0.25 |
| `folder-not-seen` | new | 1 | `check` with a work folder the sandbox cannot see |
| `nothing-run` | the trial | 0 | A script with no `requires` line: the success line, nothing run |
| `needs-newer` | the trial | 1 | `requires 1.6.0` |
| `refused-command` | the trial | 1 | A `pm` line Siril refused (`Error in line`) |
| `input-cut-short` | the trial | 1 | `load` of a stack cut short (a whole header, too few bytes) |
| `no-settings-file` | the trial | 1 | The settings file named by `-i` does not exist |
| `no-script` | the trial | 1 | The script named by `-s` does not exist; so the case has no `script.ssf` |

## The recorder's lines

The five new cases were run the adapter's way, one process each, in a new empty work folder `WORK`:

1. `WORK/stack.fits` is a link to the stack (none for `check-ok` and `folder-not-seen`).
2. `WORK/finish.ssf` is the script. `WORK/settings.ini` is written with three lines:
   `[core]`, `check_updates=false`, `swap_dir=WORK` (Siril rewrites the file in place).
3. From inside `WORK`, standard input closed:
   `flatpak run --user --unshare=network --env=PIP_NO_INDEX=1 --env=LC_ALL=C --die-with-parent --command=siril-cli org.siril.Siril -i WORK/settings.ini -d WORK -s WORK/finish.ssf`
   with every `WORK` written as the folder's whole path.
4. Standard output is kept, the status is kept, the folder is removed.

`folder-not-seen` adds `--nofilesystem=PARENT` for the folder that holds `WORK`, so the sandbox
finds an empty folder where `PARENT` is, as it does for any folder on a path it is not given.

The six cases from the trial were run the same way except: the settings file was Siril's whole
default and lay outside the work folder, `LC_ALL` was not set, and their scripts name files by
whole paths. `refused-command`, `nothing-run` and `needs-newer` are stacking and finishing scripts
of the trial, not recipe `r1`.

## The scrub filter

Applied to standard output, in this order:

1. Only whole lines that start with `log: ` are kept. Everything else Siril prints is debug text.
2. Dropped, because each holds a home path, a thread count, a run time or nothing a reader needs:
   - `log: Reading configuration file …` (the settings file's path)
   - `log: Parallel processing enabled: …` (the thread count)
   - `log: Supported file types: …`
   - `log: Execution time: …` and `log: Total execution time: …`
   - every `log:` line about Siril's Python module or its virtual environment
   - `log: FITS error: …` (the FITS library's own message; it breaks a long path across two lines)
3. The work folder's whole path becomes `WORK`.
4. Any other whole path under a home folder keeps its last name only, after `ELSEWHERE/`.
   Only `refused-command` has one.

Applied to a script: steps 3 and 4. The scripts of the five new cases hold no path and are
unchanged, byte for byte.

As regular expressions, step 2 is:

```
^log: Reading configuration file 
^log: Parallel processing enabled: 
^log: Supported file types: 
^log: (Total e|E)xecution time: 
^log: .*([Pp]ython|virtual environment)
^log: FITS error: 
```

Standard error is not kept. Nothing here is byte for byte what Siril printed; every kept line is.
