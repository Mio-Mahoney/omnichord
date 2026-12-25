import { useLanguage } from './language';

export function LanguageSettings() {
  const { language, changeLanguage, t } = useLanguage();
  return (
    <div className="language-settings" role="group" aria-label={t('Settings')}>
      <label className="select" title={t('Language')}>
        <span className="visually-hidden">{t('Language')}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor">
          <circle cx="8" cy="8" r="7" />
          <ellipse cx="8" cy="8" rx="3" ry="7" />
          <path d="M1 8h14" />
        </svg>
        <select
          value={language}
          onChange={(event) => {
            changeLanguage(event.currentTarget.value === 'pt-BR' ? 'pt-BR' : 'en');
            // Return keyboard shortcuts to the instrument after choosing.
            event.currentTarget.blur();
          }}
        >
          <option lang="en" value="en">
            English
          </option>
          <option lang="pt-BR" value="pt-BR">
            Português (Brasil)
          </option>
        </select>
      </label>
    </div>
  );
}
