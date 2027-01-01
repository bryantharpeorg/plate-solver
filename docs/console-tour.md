# A tour of the page

The console serves one web page. It is made for a phone held in one hand in the cold, and a
tablet or a laptop shows the same with more room. The page follows the night by itself: it says
in a line what is going on, and offers one wide button for what comes next.

Every phone and laptop that has it open shows the same night, and so does an AI assistant
connected over MCP, which the page calls the chat. What one of them begins the others see, and
any of them can stop it.

<p align="center">
  <img src="images/page-choose-phone.png" alt="The page on a phone, choosing a target: the star chart of M42, its height through the night along the edge of the sheet, and the list of what is up now" width="30%">
  <img src="images/page-photographing-red-phone.png" alt="The page on a phone in red light, photographing M33: the time left, the number of photos, the minutes of light, and the button End and save" width="30%">
  <img src="images/page-eyepiece-phone.png" alt="The page on a phone with an eyepiece in the focuser: M42 in the middle of the finder camera's view, a list of what is close by, and four arrows" width="30%">
</p>

*On the simulator: choosing a target, a photograph in red light, and a nebula at the eyepiece.*

To try all of it without a telescope, run `finder --simulate`
([quick start](guide/quick-start.md#2-the-whole-system-simulated)).

When the console listens on the network, another device first sees **Pair with the finder
console**: type the **Console token** once and press **Pair**
([the console manual](guide/console.md#open-it-from-a-phone)).

## What is always there

- **The window** is the black upper part: what the finder camera or the camera sees, a
  photograph as it grows, a star chart, or a map of the sky. A grey line in it says which.
- **The sheet** lies under the window, or beside it on a laptop. Its title says what is going
  on, and the line below it what to do about that.
- **The edge between them is a graph** of what matters now: the dark hours and the Moon, how
  high a target stands through the night, how wide the star is while you focus, how much of a
  photograph is done.
- **One wide button** is what comes next, always in the same place. Everything else is small and
  grey. While the telescope moves, a red **Stop** stands there instead, and beside **Done** on
  every page that lies over this one.
- **The steps along the top** are **Start**, **Focus**, **Choose** and **Shoot** with a camera
  in the focuser, and **Start**, **Choose** and **Look** with an eyepiece, with **Align** among
  them while that still has to be done. The page goes from one to the next as the night does. Tap
  a step to look there meanwhile.
- **The dots** at the top right open the menu: red light, the telescope's parts one by one, and
  **Stop the telescope**, which stops both motors whatever is going on.

The console does the work, not the page. Once a photograph has its first photo, you can put the
phone away and it goes on. Until then it may still ask about the focus.

## Start

The first time, Start asks three things and keeps the answers:

1. "What's in the focuser?" **A camera** or **An eyepiece**. The switch at the bottom of Start
   changes it on any night.
2. "Where is the telescope's computer?" Its address, and the code that stands on it in the file
   `/etc/scope-node/config.toml`, after the word `token`. The simulator doesn't ask.
3. "Where are you observing from?" Latitude and longitude, such as `40 N` and `75 W`, or **Use
   my location** where the browser allows it.

After that it lists the telescope's parts, each with how it is: the finder camera with how many
stars it sees, the camera with a button that cools it, and with its temperature once it does. A
full dot in front of a part means that all is well with it, and a triangle that it is worth a
look, such as a battery that runs low. One that doesn't answer has a cross: then the title says
which, and the line below it what to try. Tap a part for [its own page](#behind-the-dots).

On a later evening **Place** stands below the parts, with the night it was last saved. Tap it if
you have taken the telescope somewhere else since. Otherwise leave it: the place still holds.

### Collimation

On a camera night, a row **Collimation** stands below the parts where the console was started with
`--aperture-mm` and `--focal-length-mm`. It is optional, and nothing waits for it. It reads how far
the main mirror's axis misses the middle of the picture, on an artificial star about 100 m away.
Do two things by hand first:

1. Set the secondary with a red dot laser, so that the dot falls on the centre mark of the main
   mirror.
2. Put the star about 100 m away, level with the telescope if you can, and push the telescope on to
   it. Turn the focuser until the star is a wide ring, on either side of sharp. You may need an
   extension tube.

**Start checking** photographs the ring. The page reads it on one side of sharp, then asks you to
turn the focuser through the sharp point and on the same way. From then on it says how far off the
mirror is, such as "1.6 mm off", with a small circle on the picture for good and a dot for where
the axis is. Turn any one knob of the main mirror a little, and it says whether that was the right
way. At "Good" tighten the locks. **Done** ends it, and the row says how it went for the next 12
hours.

## A night with the camera

### Focus

**Focus** follows one star and says which way to turn. Any patch of stars will do, away from a
bright nebula. The star is shown large and live, with its width below it, such as "14.6 px
wide". The title is for your hand: "Turn the focuser slowly", "Turn the other way", "Keep
going", "Back to 3.4 px", and at last "In focus". It has to go past the sharpest point once and
come back, because that is how the page knows where the point is.

- **Sound** plays a tone that climbs as the star gets smaller.
- **Another star** follows a different one.
- **Done** ends it with one last look over the whole field, about ten seconds.
- On another night with the same optics, **Use last time's focus** on Start skips it.

### Choose

The best target for right now is picked already, with its star chart in the window and its height
through the night along the edge. Below it are the others, "Up now" and "Later tonight", each
with when it is best or how long it is good for.

- **All**, **Nebulae**, **Galaxies** and **Clusters** shorten the list.
- **The magnifier** finds a name, a number, a planet, the Moon or a sky position: `M13`,
  `NGC 7331`, `05h33m -05d03m`, or a place measured from a target, `M42 34' W 20' N`. What can't
  be had says why, such as "Too low tonight", and when it is up again.

**Choose M42** opens the target's page:

- **Each photo** has the length, the gain and the cooling. Tap a number to type another. The page
  says so when a length doesn't suit: "Too long here: it takes 2.5 s each."
- **How long** to photograph it: **5 min**, **1 h**, **2 h** or **Until it's low**, each with the
  hour it ends. Tap the last one again to type an hour of your own.
- With that last one, the line under the target's name says what comes after: "Then it puts
  itself away." or "Then it stays on M42." Tap the words to change them. After the shorter ones
  the telescope goes on following its target.
- **Go there first** moves to the target and shows what the camera sees. Drag the picture to
  frame it, then tap **Move it there**.
- **Mosaic** is for something larger than the camera's frame, and **Add another** for a night with
  several targets: see [Tonight's list](#tonights-list).
- **Photograph M42** does the rest: it goes there, checks the focus, centres the target and
  begins.

### Shoot

The photograph grows in the window. The sheet says how long it still takes, how many photos and
how much light are in it, how many were thrown away, and whether the focus is sharp and the
tracking steady. Tap the photograph to see it [up close](#the-photograph-up-close), and to save it
on your phone. **End and save** asks once more, then keeps what there is. **Shoot again**, **Take
darks** and **Next target** come after it.

Three things are looked after without you:

- **Focus.** It is checked before the photograph begins. When the stars have gone soft, the page
  shows one up close and waits for your hand. Turn the focuser until the star is small again, then
  tap **Check, then photograph**. **Photograph anyway** goes on without. A night's list goes on by
  itself after five minutes. A single photograph waits for a quarter of an hour and then ends,
  with nothing saved. What it compares with is the last look at the end of focusing: the median of
  the last five readings held, once five are held, from at most fifteen frames.
- **Aim.** The first photo of a target is matched with the stars, and the telescope moves until
  the target is in the middle.
- **A push.** When the telescope was knocked or pushed by hand, it goes back to its target by
  itself once it has been still for a minute, and the photograph goes on.

When the photos themselves go wrong, the page says what is likely and offers what helps: "12 of
the last 30 were soft. Check the focus." with **Focus again**, or "12 of the last 30 had no
stars. Cloud or dew?".

### Tonight's list

One list holds a night of several targets, and the telescope works through it alone. Of the
targets that are up, the one that sets first goes first. The reference and the chat call it the
imaging plan.

<p align="center">
  <img src="images/page-tonights-list-laptop.png" alt="The page on a laptop in its light colours, with tonight's list: M42, the Heart Nebula and M81, each with its hours, and their heights through the night along the edge of the window" width="92%">
</p>

- **Adding targets.** On Choose, tap **Pick several**, then each target you want, in the list or
  found by name, number or sky position. **Plan 3 targets** makes the list. On a target's own
  page, **Add another** begins a list with it, and **Add to the list** puts it on the one there
  is.
- **Sharing the night.** Each target has its hours. Tap one to give it more or less time, or to
  **Remove** it.
- **At the end**, **Put it away** turns the telescope low towards the pole, away from the Sun's
  path. **Leave it** leaves it where it points, so cap the tube before sunrise. When the list is
  done, the tracking and the cooler go off either way.
- **Start the night** starts it. If the camera hasn't been focused tonight, it says so and offers
  **Focus first**.
- **While it goes on**, the page says which target is on and what comes after it. **Change** ends
  the photograph that is on, keeps its picture and puts what is missing back on the list, and
  **Carry on with the night** goes on from there. **End the night** asks where to leave the
  telescope. Left where it is, it stops tracking, and the camera's cooler stays on until you switch
  it off (the dots, **Camera**, **Each photo**).
- **In the morning**, the list says what each target got. Tap one to see its picture
  [up close](#the-photograph-up-close).
- **A mosaic.** **Mosaic** on a target's page lays a grid of panels over the star chart, once a
  first photo has measured the camera's frame. They stand upright, as the camera takes them, with
  the stars turned behind them and a mark for north, and the page says how large the clean picture
  will be: "at least 57′ × 57′ clean", in degrees from 2° on. Choose how many across and down, and
  the minutes for each. The frame turns while they are photographed, so the size goes by the time
  too, and the page says the one for the minutes and the panels you have chosen. Tap a panel to
  give it less time, or to leave it out, which leaves a hole.
  A panel is called by its number in the grid, "panel 6 of 9". A list takes up to twenty
  photographs, and each panel is one. What doesn't fit waits for another night:
  **Carry on with the night** then photographs only what is missing, as `carry_on` does in the chat
  and the API. Tap the mosaic on the list to see how far each panel has got, and a panel to see its
  picture. The console does not join the panels. Each is saved as a picture of its own; join them
  on a computer, for example in Siril.
- **More nights.** **One more night** gives every panel the same minutes on another night, up to
  twenty of them: the picture stays the size it is and gets more light. The page says both: "30 min
  a night for each panel, 1 h in 2 nights. Every night at about the same hours." Where half the
  time on each of two nights makes the picture at least a quarter larger in area, and is still ten
  minutes for each panel, the page offers **The same light over two nights**, with that size.
  **All in one night** takes it back. A finished mosaic that was laid along the camera's frame can
  be given one more night on the same grid. After a night the list says how far it is, "1 of 2
  nights" or "Night 1, 1 of 2 panels", and each panel what it has, "1 h of 2 h".
- **How a mosaic lies.** The console lays the panels of the page, and those asked for in the chat
  without a spacing, along the camera's frame as it will lie while they are photographed, so that
  little has to be cropped. Until it knows how the camera is turned they are squares with north
  up, and there is no mark. The first photo settles where they lie. From then a panel is
  photographed only while the frame lies along it, the night is planned around those hours, and
  what is left waits for about the same hours on another night. A list with such a mosaic keeps
  its grid and counts what each panel has had, over several nights too. Every night takes every
  panel. While a list waits for those hours the page says so, "It starts at 9:10 PM, once the
  camera's frame lies along its panels.", and after one that has ended, "M42 can go on from about
  9:10 PM." Where the camera has been turned so far that the frame lies along the panels at no
  hour, it says to turn it back, or to lay the mosaic anew. Another target can be photographed
  before and after a mosaic's hours, and the list and the chart show both of its times.

### Darks and flats

They take the specks and the dark corners out of the photos. **Take darks** is offered once a
photograph is over, and **Darks and flats** is always in the camera's part. The page says when to
cover the telescope, how long it takes, and when the cover can come off. Flats need an even
light, such as the sky by day through a white cloth, and dark photos of their own right after.
They fit only the optics they were taken with. After a new filter or spacer, tap **I changed the
optics** first and take the new flats then: it sets aside all that were taken before, that day's
too. Photos go without flats until there are new ones; the page says so, and **Remove them**
deletes the old ones.

If it says "Light is getting in" although the cover sits tight, **Take them anyway** keeps them.

## A night at the eyepiece

Hands off the tube for a few seconds, and the telescope knows where it points. If the finder and
the eyepiece aren't lined up, **Align** comes next: centre a bright star in the eyepiece, then
tap that same star in the picture. It lasts until the finder is moved. **Skip** goes on without
it.

**Choose** picks what looks good in an eyepiece, with a line on what to look for. The Moon and
the planets are in the list when they are up.

### With motors

**Go to M42** moves the telescope, checks where it landed and centres the target. After that it
follows it, and the window shows the finder camera's view with a ring for the eyepiece's.

- The four arrows move the view a little, and **Bigger steps** makes them move it more.
- "Close by" lists what else is near. The names in the picture can be tapped too.
- Push the tube by hand, and the telescope holds wherever you let go. **Back to M42** goes back.
- **Stop following** lets the sky drift. **Next target** opens the list again.

### Pushed by hand

When no mount answers, Start offers **Push it by hand tonight**. After **Push it to M42** the
page shows how far it still is, such as "29° right" and "27° up", on a map of the sky that moves
with the telescope. Close to the target the finder camera's view takes over, until "On M42".

- **Sound** beeps faster the nearer it is, so you can look at the sky and not at the phone.
- "Hold still" means that the finder camera needs a moment without movement.
- Nothing follows the target, so it drifts out of the eyepiece in a minute or two.

## Behind the dots

| Part | What its page says and does |
|---|---|
| **Telescope computer** | How it runs, on mains or on battery, and how much room there is for photos. **Photographs** lists the newest 200, by night, and a tap brings it [up close](#the-photograph-up-close). The address **For the chat (MCP)**, once the console listens to other devices. **Its address or code has changed**, for as long as it is silent. |
| **Mount** | Whether it follows, moves or stands still. **Place**: where you observe from, and how low the telescope may go (**Goes no lower than**, 15° at first). **Sharpen GoTo** swings a quarter turn across the sky and learns how the base leans, so that long moves land closer. **I moved the base** makes it find out afresh where it points; it is there while the telescope stands still. |
| **Finder camera** | How many stars it matches. **Focus it** works like the camera's focus. **Line up the finder**, on a camera night, shows how to turn its screws until its middle lies in the camera's frame. **Line up the eyepiece** takes its place on the other nights. **Record** keeps what the finder sees, for testing at home. |
| **Camera** | Its temperature, and when it was focused. **Each photo**, **Keep every photo** (or only the stacked picture), **Darks and flats**, and **I changed the optics**, for after a new filter or spacer: the focus is done again, and photos go without the flats from before. |
| **Dew heaters** | Only with a box for them plugged into the telescope's computer. The box runs them by itself, and its page says how they are: how near dew is, how much each of them heats, and, when the box is silent, where to put your hand. A new box is called **New** until you have opened its page while it could be read. On Start they have a row only while there is something to know, or while they are set by hand. What can be done about them is below. |

The page of the **Dew heaters** offers only what helps just then:

- **Heat** is there whenever the box can be read. **By hand** shows the levels **Off**, **Low**,
  **Half** and **Full** for each heater, and sets nothing yet: they stay automatic until you pick
  one. One tap on a level sets it, and it stays until you go back to **Automatic**, which is one tap
  too. A level from the chat stands in place of the nearest of these, "60%" in place of **Half**. A
  level set by hand may be gone after the box has lost its 12 V, so look at it again then.
- **What does each one warm?** is asked once, on a box that is on automatic with nothing the matter.
  One press answers for both: with **Secondary** on socket A, B is the **Finder**, and pressing
  another answer changes it. From then on every line says "secondary" and not "heater A". **Other**
  keeps the socket's letter, so its heater stays "heater A", and **Nothing** ends every warning about
  that socket. Any other name can be given in the chat.
- **What they warm**, under the levels, has the answers so far and lets you change them.
- **Try again** is there when the box has power and doesn't answer. The box is then connected anew,
  as soon as nothing is followed or photographed. Where its program is missing, install that first.
- **Forget it** is there when the box is not plugged in, for one that you have sold, say. It loses
  its names, and a box once forgotten asks again when it is plugged in.
- **Not tonight** says nothing more about them until tomorrow, and the box isn't connected
  meanwhile. **Not tonight** leaves the heat as it is: a box that has its 12 V goes on as it was.
  **Use them tonight** takes that back. If the box went away while it was being connected, you are
  told all the same, because the mount or a camera may have gone with it.

A part that was set by hand elsewhere says so, with a button that puts it back.

## Red light

**Red light** turns everything red on black, photographs included, and nothing in it is brighter
than a dim red. Each phone and laptop keeps its own choice. To see a photograph's colors, open
it [up close](#the-photograph-up-close) and turn on **Color**. That is the one exception, and it
lasts until you turn it off or close the photograph.

Without red light, **Screen** chooses between **Light** and **Dark**. **Auto** is light by day
and dark after dusk.

## When something is wrong

- **On Start**, the title names the part that doesn't answer and the line says what to try, such
  as "No mount answers" and "Give it its 12 V first, then plug in the USB cable."
- **Everywhere else**, one line comes up over the sheet by itself, the worst first: "The computer
  is silent", "Is the 12 V off?", "The camera isn't cold: 12 °C", "Room for 20 min of photos",
  "The computer's battery: 18%", "No stars for 5 min". Tap it for that part's page. A mark stays
  beside the dots for as long as it is so.
- **About dew** that line speaks up only when it matters. "Dew likely: secondary is cold" comes when
  the air is close to its dew point and a heater is off, or gets no current. A heater whose plug is
  out is only noticed at half heat or more, because at less the box can't measure what a small one
  draws. "The dew heaters don't answer" and "The dew sensor is missing" come in any air, because
  then nobody can tell. Once the Sun is coming up, or a night's list has ended, only the lines about
  likely dew are left: they matter for the flats.
- **When the dew heaters don't answer**, look at the lamp on their box. Steady red means that it has
  its 12 V, so check its USB cable. Restart the telescope's computer when that cable is in, its lamp
  is steady red and it still does not come back, or when the mount or a camera went with it.
- **"It may still be moving"**: the mount hasn't confirmed a Stop. If it keeps moving, use the
  switch on the mount.
- **"Can't reach the telescope"** is about this phone's connection. A photograph that was on goes
  on without it, and the page finds its way back by itself.
- **"Asked for in the chat."** is no fault: an AI assistant moves the telescope. **Stop** stops
  that too.

## The photograph up close

Tap a photograph to see it over the whole screen. Drag it, pinch it, or tap it twice to go in. It
says what is in the picture, how many photos and how much light, and once it is over, in which
folder it is kept, and whether every single photo is there as well.

**Clean up** takes the glow out of the sky and gives the stars their own colours. Two sliders then
set how bright the picture is and how dark its sky. It changes how the picture looks on this
phone and deletes nothing, so tap it again to see the picture as it came. **Save picture** puts it
on your phone the way you see it. A laptop has **Save FITS** as well, for finishing it there.

The newest 200 finished photographs can be opened like this, on any phone and whoever was awake for
them: from the row on tonight's list, from the panel on a mosaic's map, and under the target on
Choose. **Photographs** lists them by night, the newest first: tap the dots, then **Telescope
computer**. Older ones stay on that computer, in their folders.

The photographs lie on the telescope's computer. Each phone keeps copies: of each target the one
with the most light, and all of the last day. What it hasn't seen it fetches, for the thirty targets
photographed last, while the page is open, the telescope isn't moving and nobody is focusing. Leave
the page open when you switch that computer off, and the copies are behind the dots, under
**Photographs**. The page itself comes from that computer, so it can't be opened anew until the
computer is on again.

## What the chat does instead

The page leaves out what nobody needs while standing at the telescope. An AI assistant connected
over MCP reaches all of it, and so does the [API](../crates/finder/README.md#api):

- solving a picture of your own;
- the numbers: coordinates, the tracking error, how well the pointing model fits;
- the finder camera's exposure and gain, and the camera's offset and binning;
- a photograph that ends after a number of photos instead of at an hour;
- the darks and flats of other nights, and which of them a photo would get.

## The page's words and the reference's

| On the page | In the reference, the glossary and the chat |
|---|---|
| a photograph | an imaging run |
| a photo | a sub |
| tonight's list | the imaging plan |
| following | Track |
| the telescope's computer, and its code | the scope node, and its token |
| the page's code | the console token |
| Sharpen GoTo | a second sync |
| lining up the eyepiece | the aim point |
| the chat | an MCP client |

To the page the telescope has one computer, with the console and the scope node on it, as on the
[Raspberry Pi 5 rig](architecture.md#the-raspberry-pi-5-rig). With the console on a laptop, the
photographs, the recordings and the page's code are on the laptop.

[`crates/finder/README.md`](../crates/finder/README.md) has the exact behaviour behind every
button: API routes, refusal messages, file formats, every state and ending.
[`GLOSSARY.md`](../GLOSSARY.md) defines the terms, and
[the page's own README](../crates/finder/web/src/README.md) says how it is put together and how
it should look.
