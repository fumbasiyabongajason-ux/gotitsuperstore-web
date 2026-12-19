const gate = document.getElementById("agreement-gate");
const form = document.getElementById("agreement-form");
const checkbox = document.getElementById("agreement-checkbox");
const cookieName = "gotit_shopping_agreement_v2";
const storageKey = "gotit-shopping-intelligence-terms-v1";

function hasAccepted() {
  try {
    return document.cookie.split(";").some((part) => part.trim() === `${cookieName}=accepted`)
      || window.sessionStorage.getItem(storageKey) === "accepted";
  } catch {
    return document.cookie.split(";").some((part) => part.trim() === `${cookieName}=accepted`);
  }
}

function rememberAcceptance() {
  // Session cookie: the server can now keep the gate closed on page requests
  // during this browser session. No navigation or unrelated redirect is needed.
  document.cookie = `${cookieName}=accepted; Path=/intelligence; SameSite=Lax; Secure`;
  try {
    window.sessionStorage.setItem(storageKey, "accepted");
  } catch {
    // The session cookie remains the server-readable fallback.
  }
}

if (gate && hasAccepted()) gate.remove();

if (form instanceof HTMLFormElement && gate) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (!(checkbox instanceof HTMLInputElement) || !checkbox.checked) {
      checkbox instanceof HTMLInputElement && checkbox.focus();
      return;
    }

    rememberAcceptance();
    gate.remove();
  });
}
