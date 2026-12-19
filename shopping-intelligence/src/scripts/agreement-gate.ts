const gate = document.getElementById("agreement-gate");
const form = document.getElementById("agreement-form");
const checkbox = document.getElementById("agreement-checkbox");
const storageKey = "gotit-shopping-intelligence-terms-v1";

let accepted = false;
const params = new URLSearchParams(window.location.search);

if (params.get("agreement") === "accepted") {
  accepted = true;
  try {
    window.sessionStorage.setItem(storageKey, "accepted");
  } catch {
    // The query marker still permits this page load if storage is unavailable.
  }
  window.history.replaceState(null, "", window.location.pathname);
}

try {
  accepted = accepted || window.sessionStorage.getItem(storageKey) === "accepted";
} catch {
  // Continue with the visible gate when session storage is unavailable.
}

if (accepted) {
  gate?.remove();
}

if (form instanceof HTMLFormElement && gate) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!(checkbox instanceof HTMLInputElement) || !checkbox.checked) {
      return;
    }

    try {
      window.sessionStorage.setItem(storageKey, "accepted");
    } catch {
      // The destination query marker is the fallback for this navigation.
    }

    gate.remove();
    window.location.assign("/intelligence/insights/?agreement=accepted");
  });
}
