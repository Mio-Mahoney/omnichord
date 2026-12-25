import { LanguageSettings } from './LanguageSettings';
import { useLanguage } from './language';
import { usePwaState } from './context';

export function Info() {
  const { pt } = useLanguage();
  const back = pt ? '← Voltar ao instrumento' : '← Back to the instrument';
  return (
    <main className="info">
      <header>
        <h1 tabIndex={-1}>{pt ? 'Como tocar' : 'How to play'}</h1>
        <p>
          {pt
            ? 'Toque com o teclado, o mouse ou a tela sensível ao toque.'
            : 'Play with your keyboard, mouse or touch screen.'}
        </p>
        <LanguageSettings />
        <a className="info-back" href="#/">
          {back}
        </a>
      </header>
      {pt ? <PortugueseInstructions /> : <EnglishInstructions />}
      <a className="info-back info-back-end" href="#/">
        {back}
      </a>
    </main>
  );
}

function EnglishInstructions() {
  const pwa = usePwaState();
  return (
    <>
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
    </>
  );
}

function PortugueseInstructions() {
  const pwa = usePwaState();
  return (
    <>
      <section>
        <h2>Acordes</h2>
        <p>
          Clique ou toque nos 27 botões de acordes ou use três fileiras do teclado. <kbd>Q</kbd> <kbd>W</kbd>{' '}
          <kbd>E</kbd> ... tocam os acordes maiores da fileira de cima, <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>{' '}
          ... os menores da fileira do meio e <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> ... os de sétima da
          fileira de baixo. As colunas são E♭ B♭ F C G D A E B. Assim, <kbd>Q</kbd> toca E♭ maior,{' '}
          <kbd>D</kbd> toca F menor e <kbd>B</kbd> toca G7. Vale a posição das teclas, seja qual for o idioma
          do teclado.
        </p>
        <p>Para enriquecer os acordes, segure vários botões da mesma coluna ao mesmo tempo.</p>
        <table>
          <tbody>
            <tr>
              <td>Maior + 7ª</td>
              <td>maior com sétima maior (C + C7 = Cmaj7)</td>
            </tr>
            <tr>
              <td>Menor + 7ª</td>
              <td>menor com sétima</td>
            </tr>
            <tr>
              <td>Maior + Menor + 7ª</td>
              <td>aumentado</td>
            </tr>
          </tbody>
        </table>
        <p>
          Se você segurar botões de colunas diferentes, o último que apertar escolhe a coluna. Solte esse
          botão para ouvir o acorde que continua pressionado. A regra também vale quando você segura apenas
          Maior e Menor na mesma coluna.
        </p>
        <p>
          Para formar os acordes maiores com sétima maior e os menores com sétima, o aplicativo combina duas
          gravações. Para os aumentados, que não têm gravações próprias, ele usa o baixo gravado e sintetiza
          as notas mais agudas.
        </p>
      </section>
      <section>
        <h2>Área de dedilhado (harpa)</h2>
        <p>
          As teclas de <kbd>1</kbd> a <kbd>=</kbd> tocam as 12 zonas da harpa, do grave ao agudo. Deslize o
          dedo pelas teclas ou arraste o mouse ou os dedos pela harpa. Você pode usar várias teclas e vários
          dedos ao mesmo tempo. A harpa toca as notas do acorde atual ou do último acorde quando nenhum botão
          está pressionado. Antes do primeiro acorde, ela toca C maior.
        </p>
      </section>
      <section>
        <h2>Controles</h2>
        <ul>
          <li>
            <b>Memória.</b> Quando está ligada, o acorde continua soando depois que você solta o botão, até
            que escolha outro ou pressione Parar. Quando está desligada, ele só soa enquanto você segura o
            botão.
          </li>
          <li>
            <b>Volume.</b> Ajuste separadamente o volume dos acordes, da harpa e do ritmo.
          </li>
          <li>
            <b>Transpor.</b> Sobe ou desce os acordes, a harpa e o baixo automático em até seis semitons.
            Assim, as nove colunas alcançam qualquer tom, inclusive D♭, A♭ e F♯. As colunas e o visor mostram
            o que você ouve. O loop acompanha a transposição atual.
          </li>
          <li>
            <b>Duração.</b> Define por quanto tempo as notas da harpa soam, de um toque curto até o som se
            apagar naturalmente.
          </li>
          <li>
            <b>Voz.</b> Escolha o som gravado do Omnichord ou uma voz sintetizada. Para os acordes há Órgão,
            Cordas e Palheta. Para a harpa há Caixa de música, Pinçado e Sino.
          </li>
          <li>
            <b>Expressão.</b> O vibrato faz a afinação dos acordes e da harpa oscilar. Velocidade controla a
            rapidez da oscilação. Brilho deixa o som mais fechado ou mais aberto, com o timbre original no
            centro. Com o <b>Trackpad</b> ligado, deslize dois dedos sobre o instrumento na vertical para
            mudar o vibrato e na horizontal para mudar o brilho. O painel de controles, a biblioteca e o
            restante da página continuam com a rolagem normal. Segure <kbd>Option</kbd> (<kbd>Alt</kbd>) para
            rolar a página de qualquer lugar ou desligue o Trackpad para usar sempre a rolagem normal.
          </li>
          <li>
            <b>Ritmo.</b> Escolha entre rock, valsa, rock lento, latino, foxtrot e swing. Use{' '}
            <kbd>Espaço</kbd> ou o botão Iniciar para ligar e parar o ritmo. Andamento muda a velocidade sem
            alterar a afinação da bateria.
          </li>
          <li>
            <b>Baixo automático</b> O baixo e o acorde acompanham o ritmo e seguem o acorde escolhido.
            Desligue essa opção para sustentar o acorde sobre a bateria.
          </li>
          <li>
            <b>Sincronizar.</b> O ritmo começa no próximo acorde que você tocar.
          </li>
          <li>
            <b>Parar</b> (<kbd>Esc</kbd>) silencia tudo, inclusive o loop.
          </li>
        </ul>
        <p>
          As configurações ficam salvas neste dispositivo. Alguns teclados têm limitações físicas e não
          reconhecem certas combinações de três ou mais teclas ao mesmo tempo.
        </p>
      </section>
      <section>
        <h2>Aprender acordes e músicas</h2>
        <p>
          O link <a href="#/learn">Aprender acordes e músicas</a> no rodapé abre uma biblioteca abaixo do
          instrumento com dicas de improvisação, progressões comuns e músicas para tocar. Ao abrir uma
          progressão ou música, os botões do próximo acorde se iluminam e a barra acima do instrumento mostra
          o acorde e as teclas. Toque o acorde para avançar. No fim, o guia recomeça. Você pode mudar o tom de
          qualquer música ou progressão. A biblioteca ajusta o controle Transpor para encaixar os acordes nos
          botões e sugere um ritmo e um andamento.
        </p>
      </section>
      <section>
        <h2>Loop</h2>
        <p>
          O loop grava o que você toca e repete a gravação, como um pedal de loop. Assim, você pode dedilhar
          sobre seus próprios acordes.
        </p>
        <ul>
          <li>
            <b>Gravar</b> (<kbd>Enter</kbd>) prepara a gravação. Sem ritmo, a gravação começa na primeira nota
            ou acorde e termina assim que você pressiona Gravar de novo. Com o ritmo ligado, ela começa no
            próximo compasso. A duração é arredondada para compassos inteiros e as trocas de acorde se alinham
            às colcheias.
          </li>
          <li>
            Durante a reprodução, o som dos acordes, o baixo automático e a harpa seguem os acordes do loop.
            Os botões de acordes ficam inativos até você parar o loop, a menos que a gravação não tenha trocas
            de acorde.
          </li>
          <li>
            <b>Somar</b> (<kbd>Enter</kbd> de novo) sobrepõe notas da harpa ao loop até que você pressione o
            botão novamente. <b>Desfazer</b> remove a última camada. Pressione <b>Limpar</b> duas vezes para
            apagar o loop.
          </li>
          <li>
            <b>Tocar / Parar</b> inicia e interrompe o loop sem apagá-lo. Se você gravou com ritmo, ele começa
            junto. <kbd>Esc</kbd> também para o loop.
          </li>
          <li>
            <b>Gravações…</b> permite salvar e carregar loops neste dispositivo e exportar o loop atual como
            áudio WAV, com uma ou mais repetições, ou como arquivo de gravação para guardar ou transferir. Os
            loops seguem o andamento, então você pode acelerar ou desacelerar uma gravação.
          </li>
        </ul>
        <p>O loop atual é mantido quando você recarrega a página.</p>
      </section>
      <section>
        <h2>Uso offline</h2>
        <p>
          Após a primeira visita, o navegador armazena tudo, inclusive os sons. O instrumento funciona sem
          conexão e pode ser instalado como aplicativo.{' '}
          {pwa.offlineReady
            ? 'Esta cópia já funciona offline.'
            : 'O armazenamento offline ainda não está ativo nesta página.'}
        </p>
      </section>
      <section>
        <h2>Sons</h2>
        <p>
          Os sons do Omnichord foram gravados em um <span className="nowrap">OM-27</span>. Algumas frequências
          agudas dos acordes foram filtradas para reduzir o zumbido. Você pode{' '}
          <a href="https://drive.google.com/open?id=0B1msnJF9MDkSLXJEcDRjY3lNcTA">
            baixar as amostras originais aqui
          </a>
          .
        </p>
      </section>
      <section>
        <h2>Créditos</h2>
        <p>
          Baseado no <a href="https://github.com/arcticmatt/online-omnichord">online-omnichord</a> de
          arcticmatt (<a href="https://twitter.com/pencilflip">@pencilflip</a>), o projeto por trás do site
          onlineomnichord.com. O código e as gravações do <span className="nowrap">OM-27</span> desse projeto
          deram origem a este aplicativo. Omnichord é uma marca da Suzuki. Este projeto é independente da
          Suzuki.
        </p>
        <p>
          O instrumento de verdade é ainda mais divertido. Se você gostou desta versão, experimente tocar um
          Omnichord de verdade.
        </p>
      </section>
    </>
  );
}
