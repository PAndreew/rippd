const nav = document.querySelector('#sticky-brand');
const menu = document.querySelector('#sticky-menu');
const club = document.querySelector('#club');
const account = document.querySelector('#account');
const menuAccount = menu.querySelector('[data-action="account"]');
const updateMenu = () => {
  menu.hidden = club.hidden;
  menuAccount.textContent = account.textContent;
  menuAccount.classList.toggle("sign-in", account.textContent.startsWith("Sign in"));
};
new MutationObserver(updateMenu).observe(club, {
  attributes: true,
  attributeFilter: ['hidden'],
  childList: true,
  subtree: true,
});
updateMenu();
const lastControl = document.createElement('span');
lastControl.setAttribute('aria-hidden', 'true');
lastControl.style.display = 'block';
lastControl.style.height = '1px';
club.after(lastControl);
new IntersectionObserver(([entry]) => {
  nav.hidden = entry.boundingClientRect.bottom > 0;
  if (nav.hidden) menu.open = false;
}).observe(lastControl);
menu.addEventListener('click', (event) => {
  const action = event.target.closest('button[data-action]');
  if (!action) return;
  menu.open = false;
  menu.querySelector('summary').focus();
  document.getElementById(action.dataset.action).click();
});
menu.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});
