(() => {
  const name = "prodesign_avis_galetes_v1";
  const banner = document.getElementById("cookie-preference-notice");
  const button = document.getElementById("cookie-preference-accept");
  if (!banner || !button) return;
  let remembered = false;
  try { remembered = document.cookie.split(";").some(part => part.trim() === name + "=1"); } catch {}
  if (remembered) return;
  banner.hidden = false;
  button.addEventListener("click", () => {
    try { document.cookie = name + "=1; Max-Age=15552000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : ""); } catch {}
    banner.hidden = true;
  });
})();
