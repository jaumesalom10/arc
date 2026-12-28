#!/bin/sh
# Copia consejo.js de la app a la función, como módulo.
cd "$(dirname "$0")" && { sed 1d ../../../consejo.js; echo 'export { COLOR, MOL, consejo, juntaY, molLista, relojParado, sueno7 };'; } > consejo.js
