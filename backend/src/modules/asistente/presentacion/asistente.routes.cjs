const express = require("express");
const { crearManejadores } = require("./asistente.manejadores.cjs");

// /consultar admite acceso público o con Bearer JWT opcional (rate limit por usuario o IP).
// /indexar exige estrictamente autenticación JWT y rol coordinador.
function crearAsistenteRouter({ autenticar, autenticarOpcional, soloCoordinador, ...casosDeUso }) {
  const router = express.Router();
  const m = crearManejadores(casosDeUso);

  if (autenticarOpcional) {
    router.post("/consultar", autenticarOpcional, m.consultar);
  } else {
    router.post("/consultar", m.consultar);
  }

  router.post("/indexar", autenticar, soloCoordinador, m.indexar);

  return router;
}

module.exports = { crearAsistenteRouter };
