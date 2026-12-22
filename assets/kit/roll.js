/** Shows `text` ("12,480", "99%") on digit wheels. Call again with new text and the wheels turn to it. */
export function rollNumber(element, text = element.dataset.waText ?? element.textContent.trim()) {
  element.dataset.waText = text;
  element.classList.add("wa-roll");
  let label = element.querySelector(":scope > .wa-sr");
  if (!label) {
    element.textContent = "";
    label = document.createElement("span");
    label.className = "wa-sr";
    element.append(label);
  }
  label.textContent = text;

  // Matched from the right, so the ones stay the ones as the number grows.
  const old = [...element.querySelectorAll(":scope > .wa-wheel")].reverse();
  const wheels = [...text].reverse().map((character, index) => {
    const digit = /\d/.test(character);
    let wheel = old[index];
    if (!wheel || (wheel.firstElementChild !== null) !== digit) {
      wheel = document.createElement("span");
      wheel.className = "wa-wheel";
      wheel.setAttribute("aria-hidden", "true");
      // Everything on the wheels is drawn by CSS, so copying the text doesn't pick up "0123456789".
      if (digit) wheel.append(Object.assign(document.createElement("span"), { className: "wa-strip" }));
    }
    if (digit) wheel.firstElementChild.style.setProperty("--digit", character);
    else wheel.dataset.char = character;
    return wheel;
  });
  old.forEach(wheel => { if (!wheels.includes(wheel)) wheel.remove(); });
  // Moving a node restarts its transition, so only touch the ones out of place.
  let after = null;
  for (const wheel of wheels) {
    if (wheel.parentNode !== element || wheel.nextElementSibling !== after) element.insertBefore(wheel, after);
    after = wheel;
  }
}
