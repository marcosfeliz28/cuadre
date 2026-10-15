# Verificación independiente del candidato APK de Etapa 1

Revisor: ChatGPT Nube. Consulta: 15 de octubre de 2026. Commit del informe: `f0f7ed14453414990a0f300fab5d36ee3e3c791b`; blob `744fe05acb0a9ef6205b728bdd62bc8fb86fc4b0`.

## Resultado

**Producto idéntico al código aprobado, verificado por GitHub. Metadatos EAS y bytes del APK declarados por PC; verificación externa pendiente por HTTP 403.**

No se obtuvo el APK completo, no se calculó la huella declarada y no se inspeccionó el ZIP, firma, paquete, DEX ni bibliotecas. No hubo instalación, ejecución física, compilación o publicación de la app. La aprobación técnica de 839e2b3 se conserva; la etapa permanece abierta.

[Revisión vigente](../../REVISION_ETAPA_1.md), [manifiesto/resultados](RESULTADOS.json) y [delta completo del informe](DELTA_INFORME.patch).

## Fuentes y contraste

- Informe en GitHub: `744fe05acb0a9ef6205b728bdd62bc8fb86fc4b0`; [versión exacta](https://github.com/marcosfeliz28/cuadre/blob/f0f7ed14453414990a0f300fab5d36ee3e3c791b/docs/informes/INFORME_ETAPA_1.md).
- [Diff de la entrega documental](https://github.com/marcosfeliz28/cuadre/compare/e24b2413bbae17ed1fe943b2db1434b5d5b0fa45...f0f7ed14453414990a0f300fab5d36ee3e3c791b): solo informe, +12/-10.
- [Diff de código aprobado a fuente declarada del build](https://github.com/marcosfeliz28/cuadre/compare/839e2b33592507350155b6d23be6b451170d1de2...4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba): solo tres documentos del revisor. Los árboles completos no están truncados y el producto es idéntico hasta master consultado.
- app.json y eas.json mantienen SQLCipher habilitado, allowBackup=false, preview/internal/APK con bypass explícito y production con bypass desactivado. Esto comprueba configuración versionada; no el perfil efectivo del artefacto remoto.
- GitHub check-runs y estados individuales de 4bbb616: ambos cero; sin fuente alternativa del estado EAS.
- Las 29 identidades críticas y datos declarados de PC constan separados en RESULTADOS.json.

## Consultas reales y salidas

Python 3.12.14, Linux del entorno de nube; proxy y verificación TLS heredados. Red unrestricted/enforced observada y network-policy.json version 1; VPN no configurada. Sin secretos o identidades de Expo configurados. No se inició autenticación. Las consultas fueron de solo lectura y los errores se capturaron en JSON; que el script termine no significa HTTP 200.

### Descarga y comprobación prevista

Comando exacto ejecutado:

```bash
python3 - <<'PY'
import json, hashlib, time, urllib.request, urllib.parse, zipfile, platform
from pathlib import Path
from datetime import datetime, timezone
folder=Path('/workspace/cuadre-apk-review-39dec9ea')
folder.mkdir(exist_ok=True)
url='https://expo.dev/artifacts/eas/4MOlyvcSWac0U6CmqAkSt9FLbS5i-sGE5OxnO0qLuFE.apk'
output=folder/'candidate.apk'
result={'checked_at_utc':datetime.now(timezone.utc).isoformat(),'source_url':url,'python':platform.python_version(),'method':'HTTPS GET following redirects; streamed complete response; SHA-256; ZIP directory and CRC checks; no install or execution'}
try:
    start=time.monotonic()
    digest=hashlib.sha256()
    with urllib.request.urlopen(url,timeout=60) as response,output.open('wb') as dest:
        final=urllib.parse.urlsplit(response.url)
        result.update(http_status=response.status,content_type=response.headers.get('Content-Type'),content_length_header=response.headers.get('Content-Length'),content_disposition=response.headers.get('Content-Disposition'),final_host=final.hostname,final_path=final.path)
        while True:
            chunk=response.read(1024*1024)
            if not chunk: break
            digest.update(chunk)
            dest.write(chunk)
    result.update(downloaded_bytes=output.stat().st_size,sha256=digest.hexdigest().upper(),elapsed_seconds=round(time.monotonic()-start,3))
    with zipfile.ZipFile(output) as archive:
        names=archive.namelist()
        bad=archive.testzip()
        result.update(zip_entries=len(names),android_manifest='AndroidManifest.xml' in names,classes_dex='classes.dex' in names,native_so_count=sum(n.endswith('.so') for n in names),native_abis=sorted({n.split('/')[1] for n in names if n.startswith('lib/') and n.endswith('.so')}),crc_error_entry=bad,sqlcipher_named_libraries=[n for n in names if 'sqlcipher' in n.lower()],hermes_assets=[n for n in names if 'index.android.bundle' in n or n.endswith('.hbc')])
        if 'AndroidManifest.xml' in names: (folder/'AndroidManifest.axml').write_bytes(archive.read('AndroidManifest.xml'))
    result['matches_report']=(result['http_status']==200 and result['content_type'].split(';')[0]=='application/octet-stream' and result['downloaded_bytes']==131948267 and result['sha256']=='69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585' and result['zip_entries']==1319 and result['native_so_count']==100 and result['android_manifest'] and result['classes_dex'] and bad is None)
except Exception as error:
    result['error']=type(error).__name__+': '+str(error)
(folder/'DOWNLOAD_RESULT.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result,ensure_ascii=False,indent=2))
PY
```

Salida obtenida, recuperada del JSON persistido por el comando:

```json
{
  "checked_at_utc": "2026-10-15T15:09:13.316793+00:00",
  "source_url": "https://expo.dev/artifacts/eas/4MOlyvcSWac0U6CmqAkSt9FLbS5i-sGE5OxnO0qLuFE.apk",
  "python": "3.12.14",
  "method": "HTTPS GET following redirects; streamed complete response; SHA-256; ZIP directory and CRC checks; no install or execution",
  "error": "HTTPError: HTTP Error 403: Forbidden"
}
```

La excepción HTTP impidió ejecutar la descarga completa, SHA-256 y lectura ZIP previstas en el script.

### Página EAS y consulta API

Comando exacto ejecutado:

```bash
python3 - <<'PY'
import json, urllib.request, urllib.error
from pathlib import Path
from datetime import datetime, timezone
folder=Path('/workspace/cuadre-apk-metadata-39dec9ea')
folder.mkdir(exist_ok=True)
build='39dec9ea-2021-4b86-865a-6c2043d858d1'
page='https://expo.dev/accounts/marcosfeliz28/projects/cuadre/builds/'+build
result={'checked_at_utc':datetime.now(timezone.utc).isoformat(),'page_url':page}
try:
    with urllib.request.urlopen(page,timeout=45) as response:
        html=response.read().decode('utf-8')
        (folder/'build-page.html').write_text(html)
        result['page']={'http_status':response.status,'content_type':response.headers.get('Content-Type'),'html_length':len(html),'contains_build_id':build in html,'contains_git_commit':'4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba' in html,'has_next_data':'__NEXT_DATA__' in html}
except Exception as error: result['page_error']=type(error).__name__+': '+str(error)
query='query BuildForIndependentReview($id: ID!) { builds { byId(buildId: $id) { id status platform buildProfile distribution gitCommitHash appVersion appBuildVersion createdAt completedAt artifacts { buildUrl } } } }'
try:
    request=urllib.request.Request('https://api.expo.dev/graphql',data=json.dumps({'query':query,'variables':{'id':build}}).encode(),headers={'Content-Type':'application/json','Accept':'application/json'},method='POST')
    with urllib.request.urlopen(request,timeout=45) as response:
        data=json.load(response)
        (folder/'eas-graphql.json').write_text(json.dumps(data,indent=2)+'\n')
        result['graphql_http_status']=response.status
        result['graphql']=data
except urllib.error.HTTPError as error:
    result['graphql_error']='HTTP '+str(error.code)
    try: result['graphql_error_body']=json.loads(error.read())
    except Exception: pass
except Exception as error: result['graphql_error']=type(error).__name__+': '+str(error)
(folder/'METADATA_RESULT.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result,ensure_ascii=False,indent=2))
PY
```

Salida obtenida, recuperada del JSON persistido por el comando:

```json
{
  "checked_at_utc": "2026-10-15T15:09:13.290544+00:00",
  "page_url": "https://expo.dev/accounts/marcosfeliz28/projects/cuadre/builds/39dec9ea-2021-4b86-865a-6c2043d858d1",
  "page_error": "HTTPError: HTTP Error 403: Forbidden",
  "graphql_error": "HTTP 403",
  "graphql_error_body": {
    "type": "https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/",
    "title": "Error 1010: Access denied",
    "status": 403,
    "detail": "The site owner has blocked access based on your browser's signature.",
    "instance": "a4afbe600ddb26ed",
    "error_code": 1010,
    "error_name": "browser_signature_banned",
    "error_category": "access_denied",
    "ray_id": "a4afbe600ddb26ed",
    "timestamp": "2026-10-15T15:09:13Z",
    "zone": "api.expo.dev",
    "cloudflare_error": true,
    "retryable": false,
    "owner_action_required": true,
    "what_you_should_do": "**Do not retry.** Your user-agent has been banned by the site owner.",
    "footer": "This error was generated by Cloudflare on behalf of the website owner."
  }
}
```

La API respondió Cloudflare 1010 con retryable=false. No se reintentó ni se alteró el cliente para eludir el bloqueo. El navegador conectado también informó que la ficha no era accesible; no aporta metadatos adicionales.

## Evidencia restante

PC debe publicar o referenciar la salida real de EAS build:view --json y su versión de CLI, y las salidas existentes de descarga/tamaño/hash/ZIP con sus comandos y entorno. No hace falta volver a compilar por esta actualización. La limitación HTTP de Nube no demuestra un fallo del build ni invalidez del enlace desde otros clientes.

Las pruebas físicas Android/iPhone, TestFlight y la auditoría externa final sobre el código final permanecen pendientes. Ningún dato declarado se convierte aquí en una ejecución independiente.
