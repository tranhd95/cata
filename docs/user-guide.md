# User guide

This guide tells you how to use Cata with a Line 6 Catalyst 60, 100 or 200.

- [Before you start](#before-you-start)
- [Try the demo amp](#try-the-demo-amp)
- [Connect the amp](#connect-the-amp)
- [Change the sound](#change-the-sound)
- [Presets and drafts](#presets-and-drafts)
- [Library](#library)
- [Files](#files)
- [Use a phone as a remote](#use-a-phone-as-a-remote)
- [Install Cata as an app](#install-cata-as-an-app)
- [Limits](#limits)
- [Problems and solutions](#problems-and-solutions)

## Before you start

You need:

- A Catalyst 60, 100 or 200 with firmware 2.02. Cata is tested only on a Catalyst 60. The Catalyst
  100 and 200 have the same MIDI table, so Cata should work with them, but nobody has tested it. With
  a different firmware, Cata can show or send wrong values.
- A USB cable.
- A computer with Chrome or Edge. This computer connects to the amp with the USB cable.
- Optional: a phone or tablet to use as a [paired remote](#use-a-phone-as-a-remote). iPhone and iPad
  are supported in this mode.

> [!NOTE]
> Safari, and all browsers on iPhone and iPad, cannot connect to the amp directly, because they have
> no Web MIDI. Pair them with a connected computer to control the amp.

> [!IMPORTANT]
> **Use one editor at a time.** The amp serves one editor. Before you connect, close Catalyst Edit,
> other tabs of Cata and other programs that use the amp. Two editors at the same time give wrong
> values.

## Try the demo amp

You can try Cata without an amp. The demo uses a simulated Catalyst 60 that runs in your browser. It
operates in all browsers, also on iPhone and iPad.

1. Open Cata, for example [usecata.app](https://usecata.app).
2. On the start screen, click **Try a demo amp**.

Cata connects to the simulated amp at once. The controls, presets, drafts, library and files operate as
with a real amp.

- Nothing in the demo goes to a real amp. The demo keeps its presets, drafts and library apart from the
  real ones.
- To stop the demo, click **Leave demo** in the header, or **Leave the demo** below it. The start
  screen then tells you that you left the demo.
- To open the demo from a link, add `?demo` to the address of Cata.

## Connect the amp

1. Close Catalyst Edit.
2. Connect the amp to the computer with a USB cable.
3. Make sure that the amp is on.
4. Open Cata in Chrome or Edge.
5. On the start screen, click the amp.
6. When the browser asks, allow MIDI.

Cata reads all the values from the amp. Then it shows the current preset.

The start screen shows the model and the firmware of the amp. If it shows **Not tested**, the amp is
different from the amp that Cata is tested on: a Catalyst 100 or 200, or a different firmware. The
page then shows a warning. Cata can then show or send wrong values. Make a copy of your presets before
you save (see [Files](#files)).

To stop the connection, click **Disconnect** in the header. Then you can open Catalyst Edit.

## Change the sound

- **Knobs.** Drag a knob up or down. Or select the knob and push the arrow keys.
- **Explanations.** Put the pointer on a control to see what it does.
- **Advanced settings.** Each effect has more settings. Open the advanced settings of the effect to
  see them.
- **Undo.** Push Ctrl+Z (Cmd+Z on a Mac) to undo the last change.
- **Changes on the amp.** When you turn a knob or select a preset on the amp, Cata shows the change.

### Manual

In Manual, the amp plays the positions of its own knobs. A change in Cata replaces the value of that
knob until you turn the knob on the amp. Thus a knob on the amp can point to a different value than
the sound. Cata always shows the sound.

## Presets and drafts

The amp has twelve presets, 1A to 6B, and Manual. The presets are in the list at the side of the page.

When you change a preset, Cata keeps the change as a draft:

- Cata marks the preset as not saved.
- Each changed control shows the saved value. Click the saved value, or double-click the knob, to go
  back to it.
- You can select a different preset and come back. The draft stays.
- The drafts stay after you close the page.

To keep or remove the changes to the current preset:

1. Click the readout of the preset in the header. Cata shows a list of the changes.
2. Click **Save** to write the changes to the amp, or **Discard** to go back to the saved preset.

To keep or remove the changes to all presets, click **Save all** or **Discard all** above the list of
presets. Before Cata saves, it shows the changes for each preset.

To rename, copy or save one preset, open its menu (**Rename, copy, save…**). To move or swap presets,
drag a preset to a different position in the list.

> [!CAUTION]
> When you save, the amp replaces the preset in that slot. You cannot get the old preset back. Before
> you make large changes, click **Export all** to save all twelve presets in a file. See [Files](#files).

## Library

The library keeps presets in the browser, not on the amp. Use it for presets that you do not need on
the amp now.

- To keep a copy, drag a preset from the amp to the library.
- To put a preset from the library on the amp, use **Put a copy in a slot**.
- To save the library in a file, click **Export library**.

> [!CAUTION]
> The browser can delete the library, for example when you clear the data of the site. Click
> **Export library** to keep a copy in a file.

## Files

Cata opens and saves the files of Catalyst Edit:

| File      | Contents                    |
| --------- | --------------------------- |
| `.catl6p` | One preset                  |
| `.catl6a` | A set of all twelve presets |

Catalyst Edit can open the files that Cata saves, and Cata can open the files that Catalyst Edit saves.

- To save one preset, open its menu and click **Export as file**.
- To save all twelve presets, click **Export all**.

To save a set, Cata must load each preset on the amp and read it. This takes approximately 1.4 seconds
for each preset. You hear each preset while Cata reads it.

## Use a phone as a remote

The computer keeps the USB connection to the amp. The phone or tablet controls the amp through the
computer. This also operates on iPhone and iPad. The phone can do all the things that the page on the
computer can do.

1. On the computer, connect the amp.
2. On the computer, click **Pair a phone**. Cata shows a QR code and a six-digit code.
3. On the phone, scan the QR code. As an alternative, open Cata on the phone, select
   **Pair with a computer** and type the six digits.
4. Keep the tab of Cata open on the computer.

The two devices must be on the same Wi-Fi network. Turn off a VPN, or exclude the browser from it. The
connection goes directly between the two browsers. No server relays it.

- One phone can be paired at a time.
- A code operates one time, for ten minutes.
- Show the code only to your own phone. The computer shows the paired device.
- If the connection stops, or a tab loads again, the phone connects again automatically. The tab on the
  computer must stay open.
- To stop the connection, click **Unpair** on the phone or on the computer.

## Install Cata as an app

You do not have to install Cata. But you can install it from [usecata.app](https://usecata.app), or from
a different site that uses HTTPS. Then Cata opens in its own window, with its own icon.

- **Chrome or Edge on a computer:** in the address bar, click the install icon.
- **Chrome on Android:** open the menu, then select **Add to Home screen** or **Install app**.
- **Safari on iPhone or iPad:** select **Share**, then **Add to Home Screen**.

## Limits

- Cata is tested only on a Catalyst 60 with firmware 2.02. The Catalyst 100 and 200 should work, but
  they are not tested.
- The amp serves one editor at a time.
- The amp must load a preset to read it. Thus you hear each preset when Cata saves a set.
- Some units are different from Catalyst Edit. The delay time is in milliseconds, where Catalyst Edit
  shows seconds. Some settings stay in percent.
- Safari, and all browsers on iPhone and iPad, can control the amp only in paired mode. They have no
  Web MIDI.

## Problems and solutions

| Problem                                        | Possible cause                                          | Solution                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Cata does not find the amp.                    | A different program uses the amp.                       | Close Catalyst Edit, other tabs of Cata and other MIDI programs. Open the start screen again. |
|                                                | The browser has no MIDI permission.                     | Allow MIDI in the site settings of the browser. Load the page again.                          |
|                                                | The cable or the power.                                 | Make sure that the amp is on. Use a different USB cable or port.                              |
| Cata shows "The amp was disconnected."         | The USB connection stopped.                             | Examine the cable. Click **Reconnect**.                                                       |
| The values on the page are wrong.              | Two editors used the amp at the same time.              | Close the other editor. Click **Read from amp**.                                              |
| A knob on the amp points to a different value. | The amp is in Manual, and you changed the knob in Cata. | This is correct. Cata shows the sound. See [Manual](#manual).                                 |
| The phone does not pair.                       | The devices are on different networks, or a VPN is on.  | Connect both devices to the same Wi-Fi network. Turn off the VPN.                             |
|                                                | The code is not valid.                                  | Codes operate one time, for ten minutes. Click **Pair a phone** again for a new code.         |
