# First night at the telescope

This is the order of checks for a first real night. Each check depends on the ones before it,
so don't skip ahead. It assumes:

- the [scope node](scope-node.md) is installed and its parts each pass on their own;
- the [console](console.md) runs, and your phone is paired with it.

Play it through at home first, on the [simulator](quick-start.md#2-the-whole-system-simulated):
the page shows the same words and the same buttons there. [The tour](../console-tour.md) goes
through its screens.

Keep a hand near the mount's power switch for the first hour. Every powered move passes the
console's guards: the Sun, the minimum altitude (15° by default), cable wind, the mount's range,
and the watchdog that stops the mount after a second without the console. Read
[safety and security](../safety-and-security.md) once before you start, especially what still
leaves the mount moving.

## Before you leave home

- [ ] The scope node starts with its `[mount]` and, if used, `[imaging]` tables, and
      `--probe-camera` describes the imaging camera.
- [ ] The console is built from the commit you mean to use. For imaging, it is started with
      `--astap astap_cli --astap-db-name d50`, plus `--astap-db /opt/astap` for the Ubuntu
      packages.
- [ ] The page opens on the phone without asking for the console token.
- [ ] The Raspberry Pi can join a network at the site: a site access point or a phone hotspot. The Raspberry Pi's
      on-board Wi-Fi has less range than a phone's.
- [ ] If the finder camera is a Raspberry Pi camera, its [exposure is fixed by
      hand](console.md#pair-a-scope-node). By itself it stops at 200 ms, which is too short at
      night.
- [ ] There is enough free disk for imaging: about 32 MB per full ASI071 photo, a quarter of that
      binned 2 × 2.
- [ ] A spare, flashed microSD card is in the bag (on a Pi that boots from one).
- [ ] If an AI assistant will drive, its MCP session is started after the console, so it sees
      the current tools.

## Set up

1. **Level the base.** A tilt up to about 1.2° needs nothing. 1.2–1.7° needs **Sharpen GoTo**
   (step 8) before long moves. More than about 1.7° should be shimmed. Shim before you go on; if
   you shim later, tell the page: the dots, **Stop the telescope** in case it follows something,
   then **Mount**, **I moved the base**, **Start over**.
2. **Power the mount from its 12 V supply**, then plug in its USB cable. Connect the imaging
   camera's 12 V before its USB, too.
3. **Start the scope node and open the page.** The first time, **Start** asks what is in the
   focuser, where the telescope's computer is, and where you are observing from. On a later night
   at another site, change the last one first: **Place**, below the telescope's parts.
4. **Wait until every part answers.** Start lists the telescope's parts, with a full dot in front
   of each that is well. One that doesn't answer has a cross, and the title names it: do what the
   line below the title says before you go on.

## The finder camera

5. **The first match.** Keep your hands off the tube for a few seconds. The finder camera matches
   its stars by itself, and with the mount at rest that also tells the mount where it points.
   Behind the dots, **Finder camera** says whether it has: "34 stars, matched just now." If it
   stays at "not matched yet", tap **Focus it** there.

   The finder camera sets its own exposure and gain. If it is in focus and still finds no match,
   fix them by hand ([console manual](console.md#pair-a-scope-node)): a dark site needs about
   3 s, and short exposures in town match better with the detection threshold (`sigma`) at 6.
   **Automatic**, under **Finder camera** behind the dots, puts them back.
6. **Line up the eyepiece**, if there is one in the focuser: centre a bright star in it, tap that
   same star in the picture, and press **Line up on this star**. With a camera there is nothing
   to do. Its first photo measures where it looks.

## The mount

With a camera, the page would have you focus it first. **Choose** at the top leads to the targets
all the same, and **Go there first** on a target's page moves the telescope without a photograph.
With an eyepiece, the wide button does: **Go to M42**.

7. **Stop, first.** Choose a bright target that is well up and near where the telescope points, and
   send the telescope there. While it moves, press the red **Stop**. It must stop at once. Then
   **Carry on to M42**.
8. **Sharpen GoTo.** Clear the space around the telescope, then: the dots, **Mount**, **Sharpen
   GoTo**, **Swing**. The telescope turns at least 90° in azimuth and matches the stars again.
   After that, the same row says how much the base leans.
9. **A short move** of a few degrees, to something close by. Watch how far off it lands before it
   centres the target: earlier 1° moves landed 1–2′ short, from backlash or a scale error.
10. **Two long moves** to opposite sides of the sky. Watch the cables.
11. **Push the tube by hand** while it follows a target. "Moved by hand" turns into "Holding where
    you left it" once you let go, and **Back to M42** sends it back. A nudge of less than 5′ is
    put right by itself.
12. **Follow one target for 30 minutes.** It should stay where it is in the window, and no line
    should come up over the sheet. If the title says "Not following M42", write down the line
    below it. A photograph can't outlast the following.

## The imaging camera

13. **Focus.** On Start, tap **Focus the camera**, and turn the focuser as the title says until it
    is "In focus". Lock the focuser, then tap **Done**. The last look over the whole field should
    say "In focus" too. If it asks "Were they still shrinking?", tap **Focus again** and turn
    past the sharpest point once.
14. **Each photo.** Choose a target and tap **Each photo**. The console starts with photos of 1 s.
    Make them a few seconds long, such as 5 s. They should be longer than the finder camera's own
    photos, which are 1 s at most while it sets them itself, so that it matches its stars during
    each one.
15. **Cooling** is in the same place. Leave it off, or tap the temperature: the camera cools to
    that, −10 °C at first. Tap it once more to type another. It is always below zero, so 5 means
    −5 °C, and 0 is the warmest. On a mild night begin with 0, and watch for dew.
16. **The camera's picture.** Tap **Go there first**. The window then shows a photo from the camera,
    and **New photo** takes another. The stars should be round. Once the page says "Drag the
    picture to frame it.", the camera has matched its stars as well.
17. **Darks (optional).** The dots, **Camera**, **Darks and flats**. They are for photos of one
    length at one temperature, so set those first.

## The first photograph

18. **Take 5 minutes.** Choose a bright target well above the minimum altitude, not the one the
    telescope is on. Tap **5 min**, then the wide button, such as **Photograph M33**. Watch the
    list: it goes there, checks the focus, centres the target and photographs it.
19. **Let it end.** The page says how many photos it has, and that it still follows the target.
    Tap the picture to see which folder it is in. The folder is on the computer that the console
    runs on ([where the files go](console.md#imaging-prerequisites)). It should hold `run.json`,
    the stacked picture, and under `subs/` every photo that `stack.json` lists.
20. **Stop one on its way.** Photograph another target, and press the red **Stop** while the
    telescope moves. The page says "You stopped it". The mount must come to rest and stay there.
21. **Line up the finder (optional).** Now that the camera has matched its stars, the page knows
    how far the finder is off: the dots, **Finder camera**, **Line up the finder**. Turn its
    screws until "They meet".

The console reference has an 18-step version of this for the numbers, with what to write down at
each step: [Field checklist: the first imaging run](../../crates/finder/README.md#field-checklist-the-first-imaging-run).

## When something goes wrong

| What you see | Likely cause | What to do |
|---|---|---|
| "Can't reach the telescope's computer" | The scope node is down or unreachable, or its code is wrong | Check `journalctl -u scope-node`. To type the address and the code again: the dots, **Telescope computer**, **Its address or code has changed**. |
| "Can't find the finder camera" | The scope node is on the same computer as the console, and gives up until it finds its finder camera. Nothing else answers before that. A wrong code looks the same | Check the camera's USB cable. If it was plugged in after the INDI driver started, restart `indiserver`, or add the plug-in udev rule ([scope node manual](scope-node.md#4-run-it-as-a-service)). If it stays away, `journalctl -u scope-node` says why. To type the code again: the dots, **Telescope computer**, **Its address or code has changed**. |
| "Can't reach the telescope" | The phone has lost the console | Check the phone's Wi-Fi. What was going on goes on without the phone. |
| "No match with the stars yet", and it stays | The finder camera is out of focus or covered, its exposure is too short, or its lens doesn't fit the star database | **Focus the finder**, then try a longer exposure (step 5). If its page behind the dots says that its list of stars is, or may be, for another lens, [make a database for your finder](console.md#a-pattern-database-for-your-finder). |
| "It stopped by itself" during a move, and below it that the telescope's computer lost touch | The link dropped for a second, and the watchdog stopped the mount | Improve the Wi-Fi. The stop is by design. |
| "It may still be moving" after **Stop** | The mount didn't confirm it | Press **Stop** again. If it keeps moving, switch off the mount's power. |
| The telescope doesn't start to move | A guard: Sun, altitude, cable wind, or it hasn't matched the stars yet | The line that comes up names the reason. |
| "No mount answers" | The mount got its USB cable before its power | Give it its 12 V, then plug in the USB cable again. |
| "Camera not found" | It was plugged in after the INDI driver started | Restart `indiserver`, or add the plug-in udev rule ([scope node manual](scope-node.md#4-run-it-as-a-service)). |
| The Raspberry Pi reboots or the card fails | Power | Use a better 5 V supply, and connect the camera's 12 V before its USB. |
