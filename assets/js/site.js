const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.nav');
const swahiliDictionary = window.foundationSwahili || {};
const germanDictionary = window.foundationGerman || {};
const originalTextNodes = new WeakMap();
const originalAttributes = new WeakMap();
const translatableAttributes = ['aria-label', 'alt', 'title', 'placeholder'];
const originalDocumentTitle = document.title;
let activeLanguage = 'en';

try {
  const storedLanguage = localStorage.getItem('foundation-language');
  activeLanguage = ['en', 'sw', 'de'].includes(storedLanguage) ? storedLanguage : 'en';
} catch {
  activeLanguage = 'en';
}

function localizedText(englishText) {
  if (activeLanguage === 'sw') return swahiliDictionary[englishText] || englishText;
  if (activeLanguage === 'de') return germanDictionary[englishText] || englishText;
  return englishText;
}

window.foundationTranslate = localizedText;

function createLanguageSwitch() {
  const header = document.querySelector('.header-inner');
  if (!header) return;

  const languageSwitch = document.createElement('div');
  languageSwitch.className = 'language-switch';
  languageSwitch.setAttribute('role', 'group');

  for (const [language, label] of [['en', 'EN'], ['sw', 'SW'], ['de', 'DE']]) {
    const languageButton = document.createElement('button');
    languageButton.type = 'button';
    languageButton.textContent = label;
    languageButton.dataset.language = language;
    languageButton.setAttribute('aria-label', {
      en: 'Switch to English',
      sw: 'Switch to Kiswahili',
      de: 'Switch to German'
    }[language]);
    languageButton.addEventListener('click', () => applyLanguage(language));
    languageSwitch.append(languageButton);
  }

  header.append(languageSwitch);
}

function applyLanguage(language) {
  activeLanguage = ['en', 'sw', 'de'].includes(language) ? language : 'en';
  document.documentElement.lang = activeLanguage;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let textNode = walker.nextNode();
  while (textNode) {
    if (!textNode.parentElement.closest('.language-switch, script, style')) {
      if (!originalTextNodes.has(textNode)) originalTextNodes.set(textNode, textNode.textContent);
      const original = originalTextNodes.get(textNode);
      const leading = original.match(/^\s*/)[0];
      const trailing = original.match(/\s*$/)[0];
      const phrase = original.slice(leading.length, original.length - trailing.length);
      if (phrase) textNode.textContent = `${leading}${localizedText(phrase)}${trailing}`;
    }
    textNode = walker.nextNode();
  }

  document.querySelectorAll('[aria-label], [alt], [title], [placeholder]').forEach((element) => {
    if (element.closest('.language-switch')) return;
    let originals = originalAttributes.get(element);
    if (!originals) {
      originals = {};
      originalAttributes.set(element, originals);
    }

    for (const attribute of translatableAttributes) {
      const value = element.getAttribute(attribute);
      if (value === null) continue;
      if (!(attribute in originals)) originals[attribute] = value;
      element.setAttribute(attribute, localizedText(originals[attribute]));
    }
  });

  document.title = localizedText(originalDocumentTitle);
  document.querySelectorAll('.language-switch button').forEach((button) => {
    const isActive = button.dataset.language === activeLanguage;
    button.setAttribute('aria-pressed', String(isActive));
    button.setAttribute('aria-label', localizedText({
      en: 'Switch to English',
      sw: 'Switch to Kiswahili',
      de: 'Switch to German'
    }[button.dataset.language]));
  });
  const languageSwitch = document.querySelector('.language-switch');
  if (languageSwitch) languageSwitch.setAttribute('aria-label', localizedText('Select language'));

  try {
    localStorage.setItem('foundation-language', activeLanguage);
  } catch {
    // Language still works for the current page if storage is unavailable.
  }

  window.dispatchEvent(new CustomEvent('foundation-language-change'));
}

function addAdminFooterLink() {
  const footerBottom = document.querySelector('.footer-bottom');
  if (!footerBottom || footerBottom.querySelector('a[href="admin.html"]')) return;

  const paragraph = document.createElement('p');
  const link = document.createElement('a');
  link.href = 'admin.html';
  link.textContent = 'Admin panel';
  paragraph.append(link);
  footerBottom.append(paragraph);
}

createLanguageSwitch();
addAdminFooterLink();

if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!isOpen));
    menuButton.setAttribute('aria-label', localizedText(isOpen ? 'Open navigation' : 'Close navigation'));
    navigation.classList.toggle('is-open', !isOpen);
  });

  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', localizedText('Open navigation'));
      navigation.classList.remove('is-open');
    }
  });
}

applyLanguage(activeLanguage);

document.querySelectorAll('[data-mailto-form]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const subject = encodeURIComponent(localizedText(form.dataset.subject || 'Website enquiry'));
    const body = [...formData.entries()]
      .map(([name, value]) => `${name}: ${value}`)
      .join('\n');
    const status = form.querySelector('.form-status');

    if (status) {
      status.textContent = localizedText('Your email app will open with this message ready to send.');
    }

    window.location.href = `mailto:info@greenunityafricafoundation.org?subject=${subject}&body=${encodeURIComponent(body)}`;
  });
});

document.querySelectorAll('[data-year]').forEach((element) => {
  element.textContent = new Date().getFullYear();
});