const nav = document.querySelector("#sticky-brand");
const menu = document.querySelector("#sticky-menu");
const club = document.querySelector("#club");
const account = document.querySelector("#account");
const menuAccount = menu.querySelector('[data-action="account"]');
const updateMenu = () => {
  menu.hidden = club.hidden;
  menuAccount.textContent = account.textContent;
  menuAccount.classList.toggle(
    "sign-in",
    account.textContent.startsWith("Sign in"),
  );
};
new MutationObserver(updateMenu).observe(club, {
  attributes: true,
  attributeFilter: ["hidden"],
  childList: true,
  subtree: true,
});
updateMenu();
const search = document.querySelector("#game-search");
const games = Array.from(
  document.querySelectorAll(".games article"),
  (card) => ({
    card,
    text: [
      card.querySelector("h3").textContent,
      card.querySelector(".meta").firstChild.textContent,
    ]
      .join(" ")
      .toLowerCase(),
  }),
);
function filterGames() {
  const query = search.value.trim().toLowerCase();
  let count = 0;
  for (const { card, text } of games) {
    card.hidden = !text.includes(query);
    if (!card.hidden) count++;
  }
  document.querySelector("#matches").textContent = !query
    ? "Choose a game"
    : count
      ? `${count} game${count === 1 ? "" : "s"} found`
      : "No games found";
}
search.addEventListener("input", () => {
  filterGames();
  if (!nav.hidden) {
    // Return to the first result without moving the focused search field.
    const heading = document.querySelector("#matches");
    const offset =
      nav.offsetHeight + search.closest(".challenge").offsetHeight + 6;
    window.scrollBy(0, heading.getBoundingClientRect().top - offset);
  }
});
window.addEventListener("pageshow", filterGames);
new ResizeObserver(() => {
  if (!nav.hidden)
    document.documentElement.style.setProperty(
      "--nav-height",
      `${nav.offsetHeight}px`,
    );
}).observe(nav);
const lastControl = document.createElement("span");
lastControl.setAttribute("aria-hidden", "true");
lastControl.style.display = "block";
lastControl.style.height = "1px";
club.after(lastControl);
// Show the compact header as the controls reach its lower edge, so the
// sticky search never floats above a strip of partially scrolled content.
function pinHeader() {
  const height = menu.hidden ? 41 : 61;
  nav.hidden = lastControl.getBoundingClientRect().bottom > height;
  if (nav.hidden) menu.open = false;
}
window.addEventListener("scroll", pinHeader, { passive: true });
new ResizeObserver(pinHeader).observe(club);
pinHeader();
menu.addEventListener("click", (event) => {
  const action = event.target.closest("button[data-action]");
  if (!action) return;
  menu.open = false;
  menu.querySelector("summary").focus();
  document.getElementById(action.dataset.action).click();
});
menu.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu.open) return;
  menu.open = false;
  menu.querySelector("summary").focus();
});
