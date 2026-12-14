// Aquí va el JavaScript de la web.
let veces = 0;

document.getElementById("boton").addEventListener("click", () => {
  veces++;
  document.getElementById("contador").textContent =
    `Has pulsado el botón ${veces} ${veces === 1 ? "vez" : "veces"}.`;
});
