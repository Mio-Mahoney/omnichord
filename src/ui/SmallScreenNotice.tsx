/** Shown instead of the app on a phone-sized screen, until the phone layout is redesigned. */
export function SmallScreenNotice() {
  return (
    <main className="small-screen-notice">
      <p className="brand-name">online omnichord</p>
      <h1>Not ready for phones yet</h1>
      <p>
        Online Omnichord is played with a keyboard and trackpad, and its phone layout is still being
        redesigned. Please come back on a laptop or desktop computer.
      </p>
      <p className="small-screen-notice-hint">On a computer already? Make this window larger.</p>
    </main>
  );
}
