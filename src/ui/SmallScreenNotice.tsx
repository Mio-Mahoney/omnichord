import { LanguageSettings } from './LanguageSettings';
import { useLanguage } from './language';

/** Shown instead of the app on a phone-sized screen, until the phone layout is redesigned. */
export function SmallScreenNotice() {
  const { pt } = useLanguage();
  return (
    <main className="small-screen-notice">
      <p className="brand-name">online omnichord</p>
      {pt ? (
        <>
          <h1>Ainda não temos uma versão para celular</h1>
          <p>
            O Online Omnichord foi feito para tocar com teclado e trackpad. Estamos adaptando a tela para
            celulares. Por enquanto, use um notebook ou computador de mesa.
          </p>
          <p className="small-screen-notice-hint">Já está no computador? Aumente a janela.</p>
        </>
      ) : (
        <>
          <h1>Not ready for phones yet</h1>
          <p>
            Online Omnichord is played with a keyboard and trackpad, and its phone layout is still being
            redesigned. Please come back on a laptop or desktop computer.
          </p>
          <p className="small-screen-notice-hint">On a computer already? Make this window larger.</p>
        </>
      )}
      <LanguageSettings />
    </main>
  );
}
