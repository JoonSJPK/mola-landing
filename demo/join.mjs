// Join the waitlist without leaving the demo. The same list, and the same rules, as the form on the front page (website/template.html).
const WAITLIST = "https://script.google.com/macros/s/AKfycby-tDqDoKY0SJamTwEtnlGKcxa6RF-WtH9xpNnOeraegtWGi7Ij-1p-78qM7gWqJzT9/exec";
const from = (() => { try { return new URLSearchParams(location.search).get("from") || /^\?([a-f][0-9a-f]{3})(?![^=&])/.exec(location.search)?.[1] || (document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).host : "demo"); } catch { return "demo"; } })();
const box = document.getElementById("waitlist"), form = box.querySelector("form"), said = form.querySelector(".said"), email = form.email, send = form.querySelector(".field button"), open = document.getElementById("join");
const say = (text, bad) => { said.textContent = text; said.classList.toggle("bad", !!bad); };
open.onclick = () => { box.showModal(); form.email?.focus(); };
box.addEventListener("click", e => { if (e.target === box) box.close(); }); box.querySelector(".shut").onclick = () => box.close();
form.addEventListener("submit", async e => {
  e.preventDefault(); const address = email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) { email.setAttribute("aria-invalid", "true"); say("That email doesn’t look right.", true); return email.focus(); }
  email.removeAttribute("aria-invalid"); send.disabled = true; say("Joining…");
  try {
    const body = new URLSearchParams({ email: address, website: form.website.value, from, price: "179.99" });
    for (let left = 3; ; left--) {      // the sheet can be busy for a moment; it never adds the same email twice
      const answer = await fetch(WAITLIST, { method: "POST", body }).then(r => r.json()).catch(() => ({ error: "busy" }));
      if (answer.ok) break; if (answer.error !== "busy" || !left) throw new Error(answer.error);
      await new Promise(done => setTimeout(done, (4 - left) * 1500 + Math.random() * 1500));
    }
    form.innerHTML = '<p class="done" role="status" tabindex="-1">You’re on the list. It’s free, so there’s nothing to pay.</p>'; form.firstChild.focus(); open.textContent = "You’re on the list"; open.disabled = true;
  } catch (problem) { send.disabled = false; say(problem.message === "email" ? "That email doesn’t look right." : "That didn’t go through. Please try again.", true); }
});
