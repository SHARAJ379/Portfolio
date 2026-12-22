export function initCopyEmail() {
  const button = document.querySelector("[data-copy-email]");
  const status = document.querySelector("[data-copy-status]");
  button.hidden = false;
  button.addEventListener("click", async () => {
    const email = button.dataset.copyEmail;
    try {
      await navigator.clipboard.writeText(email);
      status.textContent = "Email copied.";
    } catch {
      status.textContent = `Couldn't copy. The address is ${email}`;
    }
  });
}
