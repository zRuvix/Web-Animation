# Browser-native motion

Use this workflow for isolated effects, chat-only requests or projects without the bundled scripts. Start with the existing markup. Keep ordinary content in its final position in CSS. Add motion only after the browser can run it.

| Intent | Behavior | Reduced motion |
| --- | --- | --- |
| Reveal project cards | Rise 12 px over 320 ms. Delay adjacent items by 45 ms, capped at 180 ms. | Show all cards immediately. |
| Reorder results | Record keyed rectangles, update data, measure again, then animate the positional difference to zero over 240 ms. | Keep focus and scroll anchor. Apply the final order directly. |
| Open a detail | Match the image to its destination over 360 ms. Keep labels stationary. | Show the destination and move focus appropriately. |
| Confirm an action | Update state immediately and animate the feedback mark for 160 ms. | Keep a visible check or text status. |
| Wait for real work | Show progress only while pending. Provide an error and retry path. | Use a static status or the actual percentage. |

## Example for a plain HTML gallery

Apply `data-arrive` to existing card wrappers. Run after the markup is mounted. The snippet reveals each card once, leaves content visible when unsupported, and stops pending animations if the visitor requests less motion.

```js
function revealCards(root) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) {
    return () => {};
  }

  const active = new Set();
  const observer = new IntersectionObserver(entries => {
    let index = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const effect = entry.target.animate(
        [{ opacity: 0.4, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
        { duration: 320, fill: "backwards", delay: Math.min(index++ * 45, 180), easing: "cubic-bezier(.3,.9,.3,1)" }
      );
      active.add(effect);
      effect.onfinish = effect.oncancel = () => active.delete(effect);
    }
  });

  function stop() {
    observer.disconnect();
    for (const effect of active) effect.cancel();
    active.clear();
    reduced.removeEventListener("change", stop);
  }

  reduced.addEventListener("change", stop);
  root.querySelectorAll("[data-arrive]").forEach(card => observer.observe(card));
  return stop;
}

const disposeReveals = revealCards(document);
```

In a component, call the function on mount with the component root and run the returned cleanup on unmount. Use a dedicated wrapper if another effect transforms the same element.

## Check the interaction

Tab through the view while it moves. Trigger the action twice quickly. Switch reduced motion on mid-transition. Verify that the final state matches a fresh render, that navigation survives failure, and that no decorative copy receives focus or pointer events.
