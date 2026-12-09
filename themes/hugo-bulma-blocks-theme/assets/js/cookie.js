// Cookie consent gate: GTM and Matomo (window.kartozaLoadGTM / window.kartozaLoadMatomo,
// defined in header.html and matomo.js) only start once the visitor accepts. The choice
// is remembered in localStorage and can be revisited via the footer's "Cookie settings" link.
const COOKIE_CONSENT_KEY = "kartozaCookieConsent";

function readCookieConsent() {
  try {
    return JSON.parse(localStorage.getItem(COOKIE_CONSENT_KEY));
  } catch (error) {
    return null;
  }
}

function writeCookieConsent(analyticsAccepted) {
  localStorage.setItem(
    COOKIE_CONSENT_KEY,
    JSON.stringify({
      analytics: analyticsAccepted,
      decidedAt: new Date().toISOString(),
    })
  );
}

function applyCookieConsent(consent) {
  if (!consent || !consent.analytics) return;
  if (window.kartozaLoadGTM) window.kartozaLoadGTM();
  if (window.kartozaLoadMatomo) window.kartozaLoadMatomo();
}

const cookieContainer = document.querySelector(".cookie-container");
const acceptButton = document.querySelector(".js-cookie-accept");
const rejectButton = document.querySelector(".js-cookie-reject");
const settingsLink = document.querySelector(".js-cookie-settings");

function showCookieBanner() {
  if (cookieContainer) cookieContainer.classList.add("active");
}

function hideCookieBanner() {
  if (cookieContainer) cookieContainer.classList.remove("active");
}

if (acceptButton) {
  acceptButton.addEventListener("click", () => {
    writeCookieConsent(true);
    applyCookieConsent({ analytics: true });
    hideCookieBanner();
  });
}

if (rejectButton) {
  rejectButton.addEventListener("click", () => {
    writeCookieConsent(false);
    hideCookieBanner();
  });
}

if (settingsLink) {
  settingsLink.addEventListener("click", (event) => {
    event.preventDefault();
    showCookieBanner();
  });
}

const existingConsent = readCookieConsent();
if (existingConsent) {
  applyCookieConsent(existingConsent);
} else {
  showCookieBanner();
}
