# Contributing

Thanks for looking. The most useful things right now are the ones the README asks for under
[feedback wanted](README.md#feedback-wanted): frames from your finder camera, results on other
mounts, comparisons with Cedar or tetra3, and solves that failed or came out wrong. An issue
with the image and the command you ran is a real contribution.

## How changes land here

- Most of the code is written by AI coding agents from specifications under `specs/`, which
  the maintainer reviews and approves
  ([how this repository is built](README.md#how-this-repository-is-built)).
- Every change, the maintainer's and the agents', lands through a pull request, the required
  checks and a merge queue. [`ENVIRONMENT.md`](ENVIRONMENT.md) lists what is enforced.

## Pull requests from outside

- **Small fixes are welcome as pull requests:** a wrong command in a guide, a broken link, a
  bug with a test that shows it.
- **For anything larger, open an issue first.** Features here are built from a spec, so a good
  issue is worth more than a large patch: what you want to do at the telescope, on what
  hardware, and what happens today.
- **Leave the test oracle alone.** `reference-solutions/`, `fixtures/`, the goldens under
  `crates/*/tests/data/`, `scripts/ci/` and `.github/` decide what "correct" means, and they
  are the maintainer's ([`.github/CODEOWNERS`](.github/CODEOWNERS)). A change there to turn a
  check green will not be merged.
- **Some sentences in the documentation are read by tests,** for example in
  `crates/finder/README.md`, `docs/safety-and-security.md` and `GLOSSARY.md`. If a
  documentation change turns a test red, that is why. Keep the sentence, or say in the pull
  request why it should change.
- **Use the project's words.** [`GLOSSARY.md`](GLOSSARY.md) has them: finder camera, imaging
  camera, scope node, sync, sub, stack.

## Building and testing

The README's [development](README.md#development) section has the prerequisites and the
commands CI runs. The page under `crates/finder/web` needs Node; the Rust crates do not.

## License

Unless you say otherwise, anything you submit for inclusion is dual licensed as the project
is, under MIT or Apache-2.0 at your option, as the README's
[license](README.md#license) section says.
