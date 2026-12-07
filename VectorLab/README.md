# Vector Lab for iPhone

Vector Lab puts Scope Clock, Tek 4006 Cobweb and Lorenz on the IRIS in one iPhone app. Use the three tabs to switch instruments. Each tab keeps its simulation in memory while you switch and suspends drawing when hidden. Settings and the selected display survive a relaunch. The drawing engines and fonts run locally. Share setup opens the system share sheet with a link to the original web instrument.

## Run it

1. Open `VectorLab.xcodeproj` in Xcode on a Mac.
2. Select the **VectorLab** scheme and an iPhone simulator. Press **⌘R**. The app targets iOS 16 and later.
3. To install on your iPhone, choose your Apple development team under the app target’s **Signing & Capabilities**, select the paired phone as the run destination and press **⌘R**. Use a bundle identifier available to your team if Xcode asks. Enable Developer Mode on the phone if prompted.

Rotate for a two-column instrument panel. In portrait, swipe upward to reach additional controls. On the Lorenz display, drag to rotate and pinch to zoom. From Xcode, **⌘U** runs the display-switching and rotation smoke test.

## Source

The Swift shell provides native iPhone tabs, safe-area layout, lifecycle handling and system sharing. Bundled HTML Canvas instruments adapt Nick Caruso’s [Scope Clock](https://github.com/ngvrnd/scope-clock), [Tek 4006 Cobweb](https://github.com/ngvrnd/tek4006-cobweb) and [Lorenz on the IRIS](https://github.com/ngvrnd/lorenz-iris). The source snapshots used Git blob IDs `4e05addd750c043adb9984f71187b54da33399c0`, `72222677b556df8ae0c917615a54abcae71bc791` and `3e732dbd81156437fca09dad1c0976d1ecb1162c`, respectively.
