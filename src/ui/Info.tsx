import { usePwaState } from './context';

export function Info() {
  const pwa = usePwaState();
  return (
    <main className="info">
      <header>
        <h1 tabIndex={-1}>How to play</h1>
        <p>Play with your keyboard, mouse or touch screen.</p>
        <a className="info-back" href="#/">
          ← Back to the instrument
        </a>
      </header>

      <section>
        <h2>Chords</h2>
        <p>
          The 27 chord buttons are played with three rows of keys, or by clicking or touching them.{' '}
          <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> ... plays the top row (major chords), <kbd>A</kbd>{' '}
          <kbd>S</kbd> <kbd>D</kbd> ... the middle row (minor chords) and <kbd>Z</kbd> <kbd>X</kbd>{' '}
          <kbd>C</kbd> ... the bottom row (7th chords). The columns are E♭ B♭ F C G D A E B, so <kbd>Q</kbd>{' '}
          is E♭ major, <kbd>D</kbd> is F minor and <kbd>B</kbd> is G7. Keys work by position, so the layout is
          the same on any keyboard language.
        </p>
        <p>Hold buttons of the same column together for richer chords, as on the instrument:</p>
        <table>
          <tbody>
            <tr>
              <td>Major + 7th</td>
              <td>major 7th (C + C7 = Cmaj7)</td>
            </tr>
            <tr>
              <td>Minor + 7th</td>
              <td>minor 7th</td>
            </tr>
            <tr>
              <td>Major + Minor + 7th</td>
              <td>augmented</td>
            </tr>
          </tbody>
        </table>
        <p>
          If you hold buttons in different columns, the last button you press selects the column. Release it
          to hear the chord you're still holding. The same rule applies when you hold just major and minor in
          one column.
        </p>
        <p>
          For major 7th and minor 7th chords, the app layers two recordings. There are no recordings of
          augmented chords, so the app uses the recorded bass and synthesizes the higher notes.
        </p>
      </section>

      <section>
        <h2>Strumplate (harp)</h2>
        <p>
          The number row <kbd>1</kbd> to <kbd>=</kbd> plays the 12 zones of the strumplate from low to high.
          Slide a finger along the row to strum, or drag across the strumplate with the mouse or your fingers.
          Several keys and fingers work at once. The strumplate plays the notes of the current chord, or of
          the last one when no button is held; before the first chord it plays C major.
        </p>
      </section>

      <section>
        <h2>Controls</h2>
        <ul>
          <li>
            <b>Memory.</b> On: a chord keeps sounding after you let go of its button until you choose another
            one or press Stop. Off: a chord sounds only while held.
          </li>
          <li>
            <b>Volume</b> for chord, harp and rhythm, each on its own.
          </li>
          <li>
            <b>Transpose.</b> Shifts chords, strumplate and auto bass up or down by up to six semitones, so
            the nine chord columns reach every key (D♭, A♭, F♯ and the rest). The column names and the display
            show the key you hear. A loop plays in the current transpose.
          </li>
          <li>
            <b>Sustain.</b> How long strumplate notes ring, from a short pluck to the full natural decay.
          </li>
          <li>
            <b>Voice.</b> The chord and the strumplate each play the recorded Omnichord or a synthesized
            voice: Organ, Strings or Reed for chords; Music box, Pluck or Bell for the strumplate.
          </li>
          <li>
            <b>Expression.</b> Vibrato adds a pitch wobble to chords and strumplate (Speed sets how fast);
            Tone darkens or brightens everything, with the middle as recorded. With <b>Trackpad</b> on,
            two-finger scrolling over the instrument plays these live while you play: up and down for vibrato,
            left and right for tone. Only the instrument itself takes the gesture: the controls panel, the
            library and the rest of the page scroll as usual, and holding <kbd>Option</kbd> (<kbd>Alt</kbd>)
            while you scroll moves the page from anywhere. Turn Trackpad off for plain scrolling everywhere.
          </li>
          <li>
            <b>Rhythm.</b> Six patterns (rock, waltz, slow rock, latin, foxtrot, swing). <kbd>Space</kbd> or
            the Start button starts and stops it. Tempo changes the speed without changing the pitch of the
            drums.
          </li>
          <li>
            <b>Auto bass.</b> While the rhythm plays, bass and chord play in the pattern and follow the chord
            you choose. Turn it off to keep the chord sustained over the drums.
          </li>
          <li>
            <b>Sync start.</b> The rhythm starts with your next chord.
          </li>
          <li>
            <b>Stop</b> (<kbd>Esc</kbd>) silences everything, the loop included.
          </li>
        </ul>
        <p>
          Settings are remembered on this device. Some computer keyboards cannot report certain combinations
          of three or more keys held at once; that is the keyboard hardware, not the instrument.
        </p>
      </section>

      <section>
        <h2>Learn chords &amp; songs</h2>
        <p>
          <a href="#/learn">Learn chords &amp; songs</a> (in the footer) opens a library under the instrument:
          freestyle basics, common chord progressions with ideas for improvising over them, and songs to
          cover. Open a progression or song and the buttons of the next chord glow, while the bar above the
          instrument names the chord and its keys. Play it and the guide moves on, round and round. Each piece
          can be moved to any key; the library sets Transpose so its chords sit on the buttons, and suggests a
          rhythm and tempo.
        </p>
      </section>

      <section>
        <h2>Loop</h2>
        <p>
          The Loop controls record what you play and play it back round and round, like a loop pedal, so you
          can strum over your own chord progression.
        </p>
        <ul>
          <li>
            <b>Rec</b> (<kbd>Enter</kbd>) arms recording. Without the rhythm, recording starts with your first
            chord or note and the loop closes exactly when you press Rec again. With the rhythm running,
            recording starts on the next bar and the loop is rounded to whole bars; chord changes snap to
            eighth notes.
          </li>
          <li>
            While the loop plays, its chords drive the instrument: the pad, the auto bass and the strumplate
            follow them, and the chord buttons rest until you stop the loop. A loop recorded without any chord
            change leaves the chord buttons free.
          </li>
          <li>
            <b>Dub</b> (<kbd>Enter</kbd> again) adds strumplate notes on top of the loop until you press it
            once more. <b>Undo</b> removes the last overdub; <b>Clear</b> (press twice) removes the loop.
          </li>
          <li>
            <b>Play / Stop</b> starts and stops the loop and keeps it. A loop recorded with the rhythm starts
            the rhythm with it. <kbd>Esc</kbd> stops the loop too.
          </li>
          <li>
            <b>Takes…</b> saves loops on this device, loads them again, and exports the current loop as a WAV
            audio file (played once or several times) or as a take file to keep or move to another device.
            Loops follow the tempo, so a saved loop can be played faster or slower.
          </li>
        </ul>
        <p>The current loop is kept when you reload the page.</p>
      </section>

      <section>
        <h2>Offline</h2>
        <p>
          After the first visit everything, including all sounds, is stored by the browser, so the instrument
          works without a connection and can be installed as an app.{' '}
          {pwa.offlineReady
            ? 'This copy is ready to work offline.'
            : 'Offline storage is not active on this page yet.'}
        </p>
      </section>

      <section>
        <h2>Sounds</h2>
        <p>
          The Omnichord sounds were sampled from an <span className="nowrap">OM-27</span>. The chords have
          some high frequencies filtered out to cut down on the buzzing. The original sample pack can be{' '}
          <a href="https://drive.google.com/open?id=0B1msnJF9MDkSLXJEcDRjY3lNcTA">downloaded here</a>.
        </p>
      </section>

      <section>
        <h2>Cool links</h2>
        <ul>
          <li>
            <a href="http://www.suzukimusic.co.uk/omnichord/suzuki_omnichord.htm">Omnichord Heaven</a>
          </li>
          <li>
            <a href="https://www.youtube.com/watch?v=w4h6ESL_B0Q">gobbinjr, "Firefly"</a>
          </li>
          <li>
            <a href="https://www.youtube.com/watch?v=6ifyCBx_cRc">Adventure Time cover</a>
          </li>
          <li>
            <a href="https://www.youtube.com/watch?v=O9dkI0mxk3k">Strokes cover</a>
          </li>
          <li>
            <a href="https://www.youtube.com/watch?v=odQu6MSawOo">Guy goes ham on omnichord live</a>
          </li>
        </ul>
      </section>

      <section>
        <h2>Credits</h2>
        <p>
          Based on <a href="https://github.com/arcticmatt/online-omnichord">online-omnichord</a> by arcticmatt
          (<a href="https://twitter.com/pencilflip">@pencilflip</a>), the project behind onlineomnichord.com.
          Its code and <span className="nowrap">OM-27</span> recordings were the starting point for this app.
          Omnichord is a trademark of Suzuki; this project is not affiliated with Suzuki.
        </p>
        <p>
          The real thing is way more fun, so if you enjoy this one, try to get your hands on an omnichord.
        </p>
      </section>

      <a className="info-back info-back-end" href="#/">
        ← Back to the instrument
      </a>
    </main>
  );
}
