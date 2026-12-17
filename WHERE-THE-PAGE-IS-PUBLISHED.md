# The hub's page is not published from this repository

Until 2026-12-17 this repository carried its own `pages.yml`, deploying `ui/` to the Cloudflare Pages
project `datum-hub`. It read `secrets.CLOUDFLARE_API_TOKEN` and `secrets.CLOUDFLARE_ACCOUNT_ID`, and this
repository holds neither, so every run of it failed with an error that named the variable it could not find
- which read, to everyone including the person running the fleet, as "the Cloudflare token is missing".

It was not missing. The deploys that work all day live in `aethongroup/aethon-desktop`, which holds the
credential under the name `CF_API_TOKEN` and the account id as a literal, and which also holds the vendored
hub tree and the pin. Two repositories claiming one page is the defect; the missing secret was only how it
showed.

So the page is published from `aethongroup/aethon-desktop`, workflow `datum-hub.yml`, job `web`: it checks
out this repository at the commit named by `tools/release/datum-hub.pin`, stamps the build, publishes it,
and reads the route back. Nothing in this repository deploys.

If you are here to change the page, change `ui/` here, then bump the pin in aethon-desktop - the page and
its release then move together, which is the whole reason the pin exists.
