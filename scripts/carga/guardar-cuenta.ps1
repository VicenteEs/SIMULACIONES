# Deja en Contabo la cuenta de la prueba de carga (paso 1 del LEEME). El correo y
# la clave los escribe el dueño aquí mismo: la clave no se ve al escribirla y no
# pasa por ningún otro sitio que ~/carga/cuenta, que solo lee su usuario.
#
# En el comando remoto no hay ni una comilla doble. PowerShell 5.1 se las quita al
# pasárselo a ssh, y el 2026-11-27 el `printf "%s\n%s\n"` llegó como
# `printf %s\n%s\n`: el shell deja cada `\n` en una `n`, y el correo y la clave
# quedaron pegados en una sola línea (D-464). Van comillas simples, dobladas aquí
# porque el comando entero va entre comillas simples de PowerShell. Para las
# variables, `IFS=` y `set -f` hacen lo que harían las comillas dobles: no partir
# en palabras una clave con espacios ni expandir un `*` como comodín.
Write-Host ''
Write-Host 'Escribe el correo y la clave NUEVA de la cuenta de prueba (Lector, con el aviso ya aceptado).'
Write-Host ''
ssh -t contabo 'set -f; IFS=; mkdir -p ~/carga && chmod 700 ~/carga && read -r -p ''Correo: '' c && read -r -s -p ''Clave: '' k && echo && printf ''%s\n%s\n'' $c $k > ~/carga/cuenta && chmod 600 ~/carga/cuenta && unset k && echo listo: la cuenta quedo guardada en Contabo, $(wc -l < ~/carga/cuenta) lineas, tienen que ser 2'
