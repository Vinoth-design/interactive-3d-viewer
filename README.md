# Vanity Showroom · Phase 4

The showroom covers six vanity collections and 13 cabinet variants. Choose Cabinet Only, Vanity Combo or Complete Vanity Setup to browse the range. Selecting **View Details** turns the camera toward the chosen vanity in the same scene. The package cards retain the original Figma photography while you select a package.

## Start the showroom

Download or clone this branch and open `everdale-configurator`. Use Node.js 22 or newer. On Windows, run `Start-Showroom.cmd`. On other platforms run the following commands from the repository root.

```sh
cd everdale-configurator
node preview.mjs
```

Open [the home page](http://127.0.0.1:4173/showroom) or [Build Your Vanity Package](http://127.0.0.1:4173/showroom/package) in a WebGL 2 browser. The included preview works without installing dependencies. Press Ctrl+C to stop. Prices and stock are examples. Cart and quote actions create local drafts.

## Code and production guides

- [Showroom features, development and test commands](everdale-configurator/README.md)
- [Application structure and handoff](everdale-configurator/docs/store-release.md)
- [Room assets and camera production](everdale-configurator/atelier/README.md)
- [Original interface audit](everdale-configurator/docs/phase-4.1.md)

The current website lives under `everdale-configurator/`. The existing Everdale and Roslin product links, their assets and the earlier project documentation remain in the repository. See [the earlier configurator guide](documentation/legacy-configurator.md) for that work.
