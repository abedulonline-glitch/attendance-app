// ============ I18N ENGINE ============
const I18N_DEFAULT = "bn";
let currentLang = localStorage.getItem("appLang") || I18N_DEFAULT;

function getLang() {
  return currentLang;
}

// Dot-path key resolver (e.g., "nav.sites")
function resolveKey(lang, key) {
  const dict = LOCALES[lang];
  if(!dict) return undefined;
  if(dict[key] !== undefined) return dict[key];
  // nested support if ever used
  return key.split(".").reduce((o, k) => (o ? o[k] : undefined), dict);
}

// Translate function with variable interpolation: t("hello", {name:"Rahim"})
function t(key, vars) {
  let text = resolveKey(currentLang, key);

  if(text === undefined) {
    console.warn("⚠️ Missing i18n key:", key, "for lang:", currentLang);
    text = resolveKey(I18N_DEFAULT, key) || resolveKey("en", key) || ("[" + key + "]");
  }

  if(vars && typeof text === "string") {
    Object.keys(vars).forEach(k => {
      text = text.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
    });
  }
  return text;
}

// Apply translations to DOM
function applyTranslations(root) {
  const scope = root || document;

  // textContent
  scope.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    const val = t(key);
    if(val) {
      // ✅ ভেতরে input/button/select থাকলে textContent বদলাব না (ফর্ম মুছে যাবে)
      if(el.querySelector("input, button, select, img, a, textarea")) return;
      el.textContent = val;
    }
  });

  // placeholder
  scope.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.getAttribute("data-i18n-placeholder");
    const val = t(key);
    if(val) el.setAttribute("placeholder", val);
  });

  // title / tooltip
  scope.querySelectorAll("[data-i18n-title]").forEach(el => {
    const key = el.getAttribute("data-i18n-title");
    const val = t(key);
    if(val) el.setAttribute("title", val);
  });

  // html (for trusted dictionary content with icons)
  scope.querySelectorAll("[data-i18n-html]").forEach(el => {
    const key = el.getAttribute("data-i18n-html");
    const val = t(key);
    if(val) el.innerHTML = val;
  });

  // document direction for RTL (Urdu)
  document.documentElement.lang = currentLang;
  document.documentElement.dir = (currentLang === "ur") ? "rtl" : "ltr";
}

// Change language and persist
function changeLanguage(lang) {
  if(!LOCALES[lang]) lang = I18N_DEFAULT;
  currentLang = lang;
  localStorage.setItem("appLang", lang);
  applyTranslations();
  window.dispatchEvent(new CustomEvent("languageChanged", { detail: { lang } }));
}

// Backward compatibility with old code
function applyLanguage() {
  applyTranslations();
}

// Auto-init when DOM ready
document.addEventListener("DOMContentLoaded", () => {
  // Set select value if exists
  document.querySelectorAll("select[onchange*='changeLanguage']").forEach(sel => {
    sel.value = currentLang;
  });
  applyTranslations();
});
