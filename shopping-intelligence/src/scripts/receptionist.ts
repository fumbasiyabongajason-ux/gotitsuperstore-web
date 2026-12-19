import retailers from "../data/retailers.json";
type Retailer = { name: string; domain: string; position: number };
type Turn = { role: "user" | "assistant"; content: string };
type Source = { title: string; url: string };
const form = document.querySelector<HTMLFormElement>("#receptionist-form");
const input = document.querySelector<HTMLTextAreaElement>("#receptionist-question");
const messages = document.querySelector<HTMLElement>("#receptionist-messages");
const status = document.querySelector<HTMLElement>("#receptionist-status");
const send = document.querySelector<HTMLButtonElement>("#receptionist-send");
const promptButtons = document.querySelectorAll<HTMLButtonElement>("[data-prompt]");
const history: Turn[] = [];
function addMessage(role: "user" | "assistant", content: string, sources: Source[] = []) {
  if (!messages) return;
  const article = document.createElement("article");
  article.className = `receptionist-message ${role}`;
  const heading = document.createElement("strong");
  heading.textContent = role === "user" ? "You" : "Got It Receptionist";
  const paragraph = document.createElement("p");
  paragraph.textContent = content;
  article.append(heading, paragraph);
  if (sources.length) {
    const sourceList = document.createElement("div");
    sourceList.className = "receptionist-sources";
    for (const source of sources) {
      try {
        const url = new URL(source.url);
        if (url.protocol !== "https:") continue;
        const link = document.createElement("a");
        link.href = url.toString();
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.title || url.hostname;
        sourceList.append(link);
      } catch { /* Ignore malformed source URLs. */ }
    }
    if (sourceList.childElementCount) article.append(sourceList);
  }
  messages.append(article);
  messages.scrollTop = messages.scrollHeight;
}
async function ask(question: string) {
  const clean = question.trim();
  if (!clean || clean.length > 2000 || !send) return;
  addMessage("user", clean);
  history.push({ role: "user", content: clean });
  if (input) input.value = "";
  send.disabled = true;
  if (status) status.textContent = "The receptionist is checking the Got It shopping scope and available sources…";
  try {
    const response = await fetch("/intelligence/api/receptionist", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-8) })
    });
    const data = await response.json() as { answer?: string; sources?: Source[]; error?: string };
    if (!response.ok) throw new Error(data.error || "The receptionist could not complete that request.");
    const answer = data.answer || "I could not prepare an answer. Please try again.";
    addMessage("assistant", answer, Array.isArray(data.sources) ? data.sources : []);
    history.push({ role: "assistant", content: answer });
    if (history.length > 8) history.splice(0, history.length - 8);
    if (status) status.textContent = "Answers are limited to Got It Shopping Intelligence and the 50 Got It Superstore retailers. Prices and availability are stated only when supported by current evidence.";
  } catch (error) {
    addMessage("assistant", error instanceof Error ? error.message : "Something went wrong.");
    if (status) status.textContent = "The receptionist is not fully connected yet. The site owner may still need to add the OpenAI API key.";
  } finally { send.disabled = false; input?.focus(); }
}
form?.addEventListener("submit", (event) => { event.preventDefault(); if (input) void ask(input.value); });
for (const button of promptButtons) button.addEventListener("click", () => void ask(button.dataset.prompt || ""));
