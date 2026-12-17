# What is installed on this machine, as the hub has to read it

Fixtures for the resolver, before any code that uses it. The hub today answers "is this installed?" from its own
state file (`main.js:175` reads `statePath()`), which is only ever written by the hub's own download path - so a
program installed from the release page, from a package manager, or by an older hub is invisible, and its card
can only open the website.

The resolver's job is to answer from the machine: installed or not, where the program is, and what version it is.
These fixtures are that question asked three ways, with the awkward cases included, because the awkward cases are
the ones that make a launcher look broken:

| platform | product | what the machine says | what the resolver must answer |
| --- | --- | --- | --- |
| windows | ident | uninstall key, InstallLocation and DisplayIcon | installed, `...\IDENT\IDENT.exe`, 2.2.55 |
| windows | prism | uninstall key, DisplayIcon only | installed, `...\PRISM\PRISM.exe`, 1.0.138 |
| windows | cortex | per-machine key, `CORTEX.exe` in the key, `cortex.exe` on disk | installed, case-insensitive match |
| windows | lucid | key present, directory gone | **not installed**, stale, was 1.10.72 |
| windows | majlis | no key in either hive | not installed |
| linux | ident | `.desktop` with `Exec="/usr/bin/ident" %U` | installed, `usr/bin/ident`, 2.2.64 from the app's package.json |
| linux | prism | `.desktop` with arguments after the binary | installed, `usr/bin/prism`, 1.0.138 |
| linux | orion | `.desktop` and `TryExec` naming a binary that is gone | **not installed**, stale |
| linux | kelmo | AppImage the hub copied, no `.desktop` | installed, version from the filename, marked as a weaker source |
| linux | ident | both a deb install and an AppImage copy | the system install wins, the AppImage is an alternative |
| macos | ident, prism | bundle with Info.plist | installed, `Contents/MacOS/<CFBundleExecutable>`, version from `CFBundleShortVersionString` |
| macos | orion | bundle whose executable is missing | **not installed**, stale, was 0.5.7 |

`answers.json` is the same table in a form a test can read.

Three decisions the fixtures force, and they are the resolver's contract rather than preferences:

0. **Each product carries its own live version.** The table is what a person reads to check the code, and a table
   that gives PRISM IDENT's live build is the same defect as a card that lies about a version. The test refuses
   two products in one platform sharing a live version, and refuses a fixture product with none.
1. **Stale is not installed, and it is not absent either.** A key or a `.desktop` file or a bundle that outlives
   its files is the shape of a failed uninstall, and the card must be able to say "this was here and is not
   working" rather than offering Run on a path that cannot start.
2. **A version has a source, and so does a path, and they are not always the same place.** A `.desktop` file
   names the binary; the app's own `package.json` names the version. The registry and an Info.plist are readings;
   an AppImage's filename is a claim. A reading beats a claim, and the answer carries both sources so a card can
   say which it is showing.
3. **Two installs of one product is a normal machine, not an error.** A deb and an AppImage can both be present;
   the system install is the one a person means by "the program", and the other is reported as an alternative.

Not in the fixtures, deliberately: anything about installing. This set only asks what is already on the machine.
The install-and-wait path gets its own fixtures, with a stub installer, once this contract is agreed.
