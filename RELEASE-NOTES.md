# DATUM hub

One program that holds every program the company has, published or not, and opens each one at its
newest live build. Open it, choose Computer or Mobile, and the catalogue lists what the fleet has
actually published: the version, the day it was released, and whether it is live on the company site
or still a draft.

- **The list is not typed into the program.** The hub reads `fleet.json` at the root of this repo and
  the releases API every time it opens, and again every minute while the catalogue is on screen. A
  build published a minute ago is already there, and a new program needs one line in `fleet.json`,
  never a new hub release.
- **Newest means newest by release date**, not by sorting version strings, because the fleets do not
  share a version scheme.
- **The computer side runs what is installed** and says so when the feed carries something newer:
  a card reads `installed 0.1.10 · live 0.1.14` and offers Update beside Run. If a program refuses to
  start, the hub shows what it said instead of pretending it opened.
- **Nothing published is still shown.** A program with no build says "not published yet"; one that is
  built but not on the company site is marked Draft. That is half of what the hub is for.
- **The web button is a quick look**, opening the program's deployed site full screen with the cache
  bypassed. It is never a stand-in for the program itself.

**What this release carries:** the web build, live at https://datum-hub.pages.dev, plus Linux
(AppImage and deb), Windows (installer) and Android (APK), all built by the runner from this tag.
The web build needs no install and no signup: open the address on a phone, choose Mobile, and every
program is there with its state. No macOS leg - the macOS runner queue is capacity this repo does
not have to spare, and a release should not wait on it.

**The two choices are two layouts.** Computer is a wide landscape catalogue that fills the screen and
takes the whole width it is given; Mobile is a tall portrait one that fills the height. On a phone
the choice also turns the device, so Computer is landscape and Mobile is portrait.

**In a browser, what a tap does.** A phone build installs through the browser's own download. A
computer program says it is a computer program, names its version, and offers its live web build
instead. A program with no web build offers nothing it cannot deliver.

**On a phone, a computer program says so.** The phone build lists every program, but a desktop one
carries the line "a computer program - it cannot run on this phone" instead of a download that would
not open. A phone program's install button hands the current APK to Android.

**Tested where it was tested:** on Linux the packaged AppImage was opened and its catalogue drawn,
and install, run, update and the web quick look were exercised against real releases. The Windows
installer is built and existence-checked by this workflow, but the hub has not been opened on a
physical Windows machine yet. The Android package is built, signed and read back (package id and
versionName checked with aapt2) by this workflow, but it has not been installed on a real phone yet -
that is the first thing to try.

Unsigned like the rest of the fleet's desktop builds: Windows shows a SmartScreen warning (More
info, then Run anyway).

## Install

- **Android:** download `DATUM-<version>.apk` and open it. Android asks to allow installs from the
  app you downloaded it with, then installs. It replaces an earlier hub build in place.
- **Windows:** download `DATUM-<version>-Setup.exe` and run it. The installer asks where to put it
  and installs per user, so no administrator password is needed.
- **Linux (AppImage):** download `DATUM-<version>.AppImage`, `chmod +x` it, run it. It needs FUSE,
  which every desktop distribution ships; on a system without it, use the deb.
- **Linux (deb):** `sudo apt install ./datum-hub_<version>_amd64.deb`
