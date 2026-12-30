// Istanbul installs its mouse handlers on the header cells at load time.
// Native button clicks bubble to those same handlers.
window.addEventListener("load", () => {
  const headers = document.querySelectorAll(".coverage-summary th[data-col]");
  function reflectSort() {
    for (const header of headers) {
      if (header.classList.contains("sorted")) header.setAttribute("aria-sort", "ascending");
      else if (header.classList.contains("sorted-desc")) header.setAttribute("aria-sort", "descending");
      else header.removeAttribute("aria-sort");
    }
  }

  for (const header of headers) {
    const button = document.createElement("button");
    const column = header.dataset.col;
    button.textContent = header.textContent.trim() || (column === "pic" ? "Chart" : "Count");
    if (column.endsWith("_raw")) {
      button.setAttribute("aria-label", `Count of covered ${column.split("_")[0]}`);
    }
    button.append(header.querySelector(".sorter"));
    header.replaceChildren(button);
    header.addEventListener("click", reflectSort);
  }
  reflectSort();
});
