# Accessories run through INDI's drivers as the scope node's own children; cameras stay on INDI's server, and the mount stays off INDI

An accessory is what is plugged into the scope node's computer besides its cameras and the mount. The first is a Pegasus Astro Pocket Powerbox Micro, which runs the dew heaters; an electronic focuser and a filter wheel are expected. When the console says so, the scope node runs INDI's driver for it as its own child program, and speaks INDI's XML with it over the program's own input and output. That is how `indiserver` runs its drivers too, so the driver is INDI's, unchanged, and there is no server, no network port and no line of configuration in between: the node knows the accessory by its USB name and gives the driver that port. We chose this so that plugging an accessory in is all there is to do, and because ADR-0002's reasons hold here as well: the handling of the hardware is INDI's, and not code of ours that only the telescope could test. INDI's serial drivers search every serial port when their own does not answer, the mount's too, so the node has the driver turn that search off and take its one port before it may connect. The driver ends when the accessory is let go or the node ends. How the heat is controlled is the box's own business: it runs the heaters from its own air sensor, and the node reads it and changes it only when asked.

Cameras stay on INDI's server, as ADR-0002 has them: two cameras of one maker share a driver there, and nothing about them changes. The mount never goes over INDI: ADR-0001 stands, and the node drives the axes itself and keeps the mount's serial port to itself.

## Considered Options

- **Our own driver over the box's published serial commands.** Rejected: it is code that only the real box could test, for something INDI's driver already does.
- **INDI's driver behind `indiserver`, as the cameras have it.** Rejected: a service file to edit for each accessory, a server that takes every driver down with it when it is restarted, and a port open to the network. The cameras' server is restarted whenever a ZWO camera is plugged in, if the guide's optional rule is there.
- **INDIGO's driver.** Rejected: it needs a second server beside INDI's.
- **The maker's own program.** Rejected: it runs on Windows only.
- **Dew control of our own**, from the air's readings. Rejected: the box does it by itself, and goes on when the console, the node or the driver does not.

## Consequences

- The next serial accessory that INDI has a driver for is one more line in the node's table and one adapter beside the Powerbox's. The safe connection is already there, in one place.
- What INDI's driver answers to a setting is not what the box did, so the node believes only what the box reports afterwards (`crates/scope-node/README.md`, § Accessories).
- A driver that INDI changes may need changes here. The adapter was written from INDI 1.9.9.
- INDI is LGPL-2.1-or-later. Its driver is a separate program that the node starts and never links.
