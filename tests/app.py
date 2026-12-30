# Pruebas de la app en un navegador del tamaño de un iPhone. Arranca su propio servidor.
#   pip install playwright && playwright install chromium
#   python tests/app.py                 (Windows: py tests\app.py)
import base64, functools, http.server, os, struct, tempfile, threading, zlib
from playwright.sync_api import sync_playwright

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Callado(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Callado, directory=RAIZ))
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://localhost:{srv.server_port}/'

def png(i):                                   # una foto lisa de otro color cada vez
    fila = b'\0' + bytes([40 * i % 256, 90, 200 - 30 * i]) * 60
    def t(n, d): return struct.pack('>I', len(d)) + n + d + struct.pack('>I', zlib.crc32(n + d))
    ruta = os.path.join(tempfile.gettempdir(), f'foto{i}.png')
    with open(ruta, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + t(b'IHDR', struct.pack('>IIBBBBB', 60, 40, 8, 2, 0, 0, 0)) + t(b'IDAT', zlib.compress(fila * 40)) + t(b'IEND', b''))
    return ruta
FOTOS = [png(i) for i in range(5)]

pasadas, errores = 0, []
def ok(nombre, cond, detalle=''):
    global pasadas
    if cond: pasadas += 1; print('✔', nombre)
    else: errores.append(nombre); print('✘', nombre, detalle)

with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva():
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, service_workers='block', locale='es-ES')
        g = c.new_page()
        g.on('pageerror', lambda e: ok('sin errores de JavaScript', False, str(e)))
        g.goto(U); g.wait_for_timeout(700)
        return g
    def ir(g, s): g.evaluate('(s) => { location.hash = s; }', s); g.wait_for_timeout(500)
    def tabla(g, a): return g.evaluate("async (a) => (await (await import('/js/db.js')).listar(a)).map((r) => ({ ...r, imagen: !!r.imagen, archivo: !!r.archivo, fotos: (r.fotos ?? []).length }))", a)

    # ---------- Agenda / Hoy ----------
    g = nueva(); ir(g, 'agenda')
    caja, enviar, archivo = '#vista-agenda textarea', '#vista-agenda .enviar', '#vista-agenda .chat-caja input[type=file]'
    def apuntar(t): g.fill(caja, t); g.click(enviar); g.wait_for_timeout(400)
    textos = lambda sel: g.evaluate("(s) => [...document.querySelectorAll(s + ' .texto')].map((x) => x.textContent)", sel)
    apuntar('15,30-17 Hacer interfaces')
    apuntar('1) Terminar DIN\n2) Mandar correo')              # en otro envío: se pegan a la última hora
    apuntar('-Natación\nchaleco')
    ok('la «H» se conserva y los pasos van tras su hora', textos('.ag-horas') == ['Hacer interfaces', '1) Terminar DIN', '2) Mandar correo'], textos('.ag-horas'))
    ok('«Para hacer» solo tiene lo que no lleva hora ni número', textos('.ag-sueltas') == ['Natación', 'chaleco'], textos('.ag-sueltas'))

    def editar(t): g.locator('#vista-agenda .fila-cuerpo', has_text=t).first.click(); g.get_by_text('Editar', exact=True).click(); g.wait_for_timeout(200)
    editar('chaleco'); g.fill(caja, 'chaleco azul'); g.wait_for_timeout(800); g.get_by_text('Listo', exact=True).click(); g.wait_for_timeout(400)
    ok('lo editado sube arriba', textos('.ag-sueltas') == ['chaleco azul', 'Natación'], textos('.ag-sueltas'))
    editar('Mandar correo'); g.fill(caja, '2) Mandar el correo'); g.get_by_text('Listo', exact=True).click(); g.wait_for_timeout(400)
    ok('editar un paso no lo saca de su hora', '2) Mandar el correo' in textos('.ag-horas'), textos('.ag-horas'))
    editar('Natación'); g.fill(caja, '19 Natación'); g.get_by_text('Listo', exact=True).click(); g.wait_for_timeout(400)
    ok('ponerle hora al editar la guarda', any(r['texto'] == 'Natación' and r.get('hora') == '19:00' for r in tabla(g, 'agenda')))

    # ---------- Fotos ----------
    g.locator(archivo).set_input_files(FOTOS[:3]); g.wait_for_timeout(700)
    apuntar('20 fotos')
    mia = lambda: next(r for r in tabla(g, 'agenda') if r['texto'].startswith('fotos'))
    ok('tres fotos en una tarea', mia()['imagen'] and mia()['fotos'] == 2, mia())
    editar('fotos'); g.fill(caja, '20 fotos bien'); g.wait_for_timeout(800)
    ok('editar el texto no toca las fotos', mia()['fotos'] == 2)
    g.locator(archivo).set_input_files(FOTOS[3]); g.wait_for_timeout(400); g.get_by_text('Listo', exact=True).click(); g.wait_for_timeout(500)
    ok('añadir otra al editar la suma', mia()['fotos'] == 3, mia())
    g.locator(archivo).set_input_files(FOTOS[0]); g.wait_for_timeout(300)
    g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(400)
    ok('volver a la app no pierde la foto a medias', g.locator('.estado-caja .adjunto-quitable').count() == 1)
    g.locator('.estado-caja .adjunto-quitable button').click()

    dias = g.locator('.agenda-semana button:not(.es-hoy)')
    g.locator(archivo).set_input_files(FOTOS[1]); g.wait_for_timeout(300)
    dias.first.click(); g.wait_for_timeout(400); g.locator('#vista-agenda .cabecera .atras').click(); g.wait_for_timeout(400)
    ok('cambiar de día no pierde la foto a medias', g.locator('.estado-caja .adjunto-quitable').count() == 1)
    g.locator('.estado-caja .adjunto-quitable button').click()
    editar('fotos'); g.locator(archivo).set_input_files(FOTOS[4]); g.wait_for_timeout(500)
    dias.first.click(); g.wait_for_timeout(400); g.locator('#vista-agenda .cabecera .atras').click(); g.wait_for_timeout(400)
    ok('una foto añadida al editar se guarda en el acto', mia()['fotos'] == 4, mia())
    g.locator('#vista-agenda .fila-cuerpo', has_text='fotos bien').click(); g.get_by_text('Quitar fotos…').click(); g.wait_for_timeout(200)
    g.locator('.hoja .con-nodo').nth(1).click(); g.wait_for_timeout(400)
    ok('se puede quitar una sola foto', mia()['fotos'] == 3, mia())
    g.get_by_text('Deshacer', exact=True).click(); g.wait_for_timeout(400)
    ok('y deshacerlo', mia()['fotos'] == 4, mia())
    editar('Hacer interfaces'); g.fill(caja, '12 Hacer interfaces'); g.wait_for_timeout(800); g.get_by_text('Listo', exact=True).click(); g.wait_for_timeout(500)
    ok('los pasos siguen a su hora si la cambias', [r['hora'] for r in tabla(g, 'agenda') if r.get('paso')] == ['12:00', '12:00'], tabla(g, 'agenda'))
    apuntar('Lista de tareas:\n1) uno\n2) dos')
    ok('la lista de tareas no se recorta', g.evaluate("() => { const e = document.querySelector('.ag-lista'); return e.scrollHeight - e.clientHeight; }") <= 1)

    # ---------- Sin fecha: tres seguidas ----------
    for i, t in enumerate(['uno', 'dos', 'tres']):
        g.click('.fab-sinfecha'); g.wait_for_timeout(300)
        g.locator('#vista-agenda .nota-area').click(); g.keyboard.press('Control+End'); g.keyboard.type(('\n' if i else '') + t); g.wait_for_timeout(700)
        g.locator('#vista-agenda .nota-editor .atras').click(); g.wait_for_timeout(500)
    hoja = lambda: g.evaluate("async () => (await (await import('/js/agenda/sinfecha.js')).leerHoja())?.texto")
    ok('Sin fecha: tres seguidas y están las tres', hoja() == 'uno\ndos\ntres', hoja())
    ir(g, 'inicio')
    g.fill('.inicio-apuntar input', 'cuatro'); g.click('.inicio-apuntar button'); g.wait_for_timeout(500)
    ok('Sin fecha desde Inicio entra arriba', hoja() == 'cuatro\nuno\ndos\ntres', hoja())
    g.evaluate("async () => (await import('/js/agenda/sinfecha.js')).crear('de otro móvil\\ndos')"); 
    ok('dos hojas se unen sin perder ni repetir', sorted(hoja().split('\n')) == sorted(['cuatro', 'uno', 'dos', 'tres', 'de otro móvil']), hoja())
    g.locator('.atajo', has_text='Sin fecha').click(); g.wait_for_timeout(600)
    ok('el atajo abre la hoja', 'de otro móvil' in g.locator('#vista-agenda .nota-area').inner_text())
    g.locator('#vista-agenda .nota-editor .atras').click(); g.wait_for_timeout(400)

    # ---------- Fotos en Notas, Compras, Claude y Galería ----------
    ir(g, 'compras')
    g.locator('#vista-compras input[type=file]').first.set_input_files(FOTOS[:2]); g.wait_for_timeout(500)
    g.fill('#vista-compras textarea', 'Velcros'); g.click('#vista-compras .enviar'); g.wait_for_timeout(500)
    ok('Compras: dos fotos', tabla(g, 'compras')[0]['fotos'] == 1)
    ir(g, 'notas'); g.click('#vista-notas .fab'); g.wait_for_timeout(300); g.keyboard.type('Mi nota'); g.wait_for_timeout(700)
    for i in range(2): g.locator('#vista-notas .nota-editor input[type=file]').set_input_files(FOTOS[i]); g.wait_for_timeout(500)
    g.locator('#vista-notas .nota-editor .atras').click(); g.wait_for_timeout(500)
    ok('Notas: la segunda foto no borra la primera', tabla(g, 'notas')[0]['imagen'] and tabla(g, 'notas')[0]['fotos'] == 1)
    ir(g, 'claude'); g.click('#vista-claude .fab'); g.wait_for_timeout(300)
    for i in range(2): g.locator('#vista-claude input[type=file]').set_input_files(FOTOS[i]); g.wait_for_timeout(500)
    g.locator('#vista-claude .claude-form .atras').click(); g.wait_for_timeout(500)
    ok('Claude: dos fotos', tabla(g, 'ia')[0]['fotos'] == 1)
    ir(g, 'perris'); g.click('#vista-perris .fab'); g.wait_for_timeout(300)
    g.locator('#vista-perris .perris-input').nth(0).fill('Ana'); g.locator('#vista-perris .perris-input').nth(1).fill('5')
    g.locator('#vista-perris input[type=file]').set_input_files(FOTOS[:2]); g.wait_for_timeout(500)
    g.click('#vista-perris .guardar'); g.wait_for_timeout(500)
    ok('Perris: dos fotos', tabla(g, 'perris')[0]['fotos'] == 1, tabla(g, 'perris'))
    g.locator('.perris-tarjeta').first.click(); g.wait_for_timeout(400)
    ok('Perris: la ficha enseña las dos', g.locator('.perris-mov img').count() == 2)
    ir(g, 'galeria')
    ok('Galería: salen las de Perris', g.locator('.gal-origen', has_text='Perris').count() == 2)
    antes = g.locator('.gal-tile').count()
    g.locator('.gal-anadir input').set_input_files(FOTOS[:3]); g.wait_for_timeout(900)
    g.locator('.gal-anadir input').set_input_files(FOTOS[4]); g.wait_for_timeout(700)
    ok('Galería: se añaden y ninguna sustituye a otra', g.locator('.gal-tile').count() == antes + 4, (antes, g.locator('.gal-tile').count()))
    r = g.evaluate("""async () => {
      const gal = await import('/js/galeria/datos.js'), db = await import('/js/db.js');
      const antes = await gal.listarMedios(); const zip = await gal.crearZipGaleria(antes);
      for (const a of ['agenda', 'notas', 'compras', 'ia']) for (const x of await db.listar(a)) { delete x.imagen; delete x.fotos; await db.guardar(a, x); }
      const x = await gal.restaurarZipGaleria(zip); return [antes.length, x.restaurados, (await gal.listarMedios()).length]; }""")
    ok('el ZIP de la Galería devuelve todas las fotos', r[0] == r[1] == r[2], r)

    # ---------- Copia JSON ----------
    r = g.evaluate("""async () => {
      const db = await import('/js/db.js'), cp = await import('/js/copia.js');
      const cuenta = async () => { let n = 0; for (const a of ['agenda','notas','compras','ia','bandeja','perris']) n += (await db.listar(a)).length; return n; };
      const antes = await cuenta(), e = JSON.parse(JSON.stringify(await cp.exportar()));
      await cp.restaurar(e); const igual = await cuenta();
      const n = e.almacenes.notas[0]; n.texto = 'del portátil'; n.mod = Date.now() + 1e5; const r2 = await cp.restaurar(e);
      n.texto = 'vieja'; n.mod = 1; await cp.restaurar(e);
      const nota = (await db.listar('notas')).find((x) => x.uid === n.uid);
      return { antes, igual, fin: await cuenta(), texto: nota.texto, fotos: nota.fotos?.length, act: r2.actualizados }; }""")
    ok('importar el JSON no duplica ni pierde', r['antes'] == r['igual'] == r['fin'], r)
    ok('gana la versión más nueva y conserva sus fotos', r['texto'] == 'del portátil' and r['fotos'] == 1 and r['act'] == 1, r)

    # ---------- Notas: deslizar para recargar y orden ----------
    g.evaluate("async () => { const n = await import('/js/notas/datos.js'); await n.crear('otra'); }")
    ir(g, 'notas')
    g.evaluate("""() => { const z = document.querySelector('#vista-notas .scroll'); const t = (n, y) => { const e = new Event(n, { bubbles: true }); e.touches = [{ clientY: y }]; z.dispatchEvent(e); }; t('touchstart', 200); t('touchmove', 330); t('touchend', 330); }""")
    ok('deslizar para recargar enseña «Actualizando…»', g.locator('#vista-notas .recarga.girando').count() == 1)
    g.wait_for_timeout(900)
    ok('y se recoge al terminar', g.locator('#vista-notas .recarga.visible').count() == 0)
    ok('la última editada, arriba', g.locator('.nota-tarjeta strong').first.inner_text() == 'otra', g.locator('.nota-tarjeta strong').all_inner_texts())

    # ---------- Markdown (Obsidian) ----------
    r = g.evaluate("""async () => {
      const n = await import('/js/notas/datos.js'), m = await import('/js/notas/markdown.js');
      const html = '<div>Título: uno/dos</div><div>hola <b>negrita</b> y <i>cursiva</i> <u>sub</u> <s>no</s></div><h2>Sección</h2><ul class="tareas"><li class="hecha">hecha</li><li>falta</li></ul><ul><li>punto</li></ul><ol><li>a</li><li>b</li></ol><div>2 * 3 * 4 y Champions**</div>';
      const t = document.createElement('div'); t.innerHTML = html;
      const nota = await n.crear([...t.querySelectorAll('div,h2,li')].map((x) => x.textContent).join('\\n'), null, html);
      const md = m.aMarkdown(nota), d = m.deMarkdown(md, 'x.md');
      const conCola = m.deMarkdown(md.trimEnd() + '\\n\\n%% fin del texto importado %%\\n\\n## Relacionado\\n\\n[[Volvo S40]]\\n', 'Volvo.md');
      return { md, nombre: m.nombreArchivo(nota), html: d.html === n.limpiarHtml(html), dHtml: d.html, uid: d.uid === nota.uid, texto: d.texto === nota.texto, mismo: m.mismoTexto(nota, d), cola: conCola.mdCola, sinCola: !conCola.texto.includes('Relacionado'), vuelta: m.aMarkdown({ ...nota, ...conCola }).includes('[[Volvo S40]]') }; }""")
    ok('Markdown: ida y vuelta sin perder formato', r['html'] and r['uid'] and r['texto'] and r['mismo'], r)
    ok('Markdown: «Relacionado» se guarda y vuelve igual', r['cola'] == '## Relacionado\n\n[[Volvo S40]]' and r['sinCola'] and r['vuelta'])
    ir(g, 'obsidian')
    n = len(tabla(g, 'notas'))
    cambiada = r['md'].replace('falta', 'falta mucho').encode()
    fichero = lambda nombre, d: {'name': nombre, 'mimeType': 'text/markdown', 'buffer': d}
    g.locator('.obsidian input[type=file]').set_input_files([fichero('Título uno dos.md', cambiada), fichero('Nueva.md', '# Nueva\n\ntexto'.encode()), fichero('2026-12-30.md', b'---\ntipo: dia\n---\n# Dia')])
    g.wait_for_timeout(500)
    ok('Obsidian: enseña la lista antes de guardar', g.locator('.obs-previa .obs-fila').count() == 2 and len(tabla(g, 'notas')) == n)
    g.get_by_text('Guardar las marcadas').click(); g.wait_for_timeout(500)
    ts = [x['texto'] for x in tabla(g, 'notas')]
    ok('Obsidian: actualiza la misma nota y crea la nueva', len(ts) == n + 1 and any('falta mucho' in t for t in ts), ts)
    g.locator('.obsidian input[type=file]').set_input_files([fichero('Nueva.md', '# Nueva\n\ntexto'.encode())]); g.wait_for_timeout(400)
    ok('Obsidian: traerla otra vez no la duplica', g.locator('.obs-previa .obs-fila').count() == 0 and len(tabla(g, 'notas')) == n + 1)
    g.locator('.obsidian input[type=file]').set_input_files([fichero('Título uno dos.md', cambiada.replace(b'mucho', b'poco'))]); g.wait_for_timeout(400)
    g.get_by_text('Guardar las marcadas').click(); g.wait_for_timeout(300); g.get_by_text('Deshacer', exact=True).click(); g.wait_for_timeout(400)
    ok('Obsidian: «Deshacer» devuelve la nota', any('falta mucho' in x['texto'] for x in tabla(g, 'notas')))

    ir(g, 'compras'); g.click('#menu-mas'); g.wait_for_timeout(200); g.locator('#nav [data-id=notas]').click(); g.wait_for_timeout(300)
    ok('con «Más» abierto, un toque cambia de sección', g.locator('#vista-notas.activo').count() == 1 and g.locator('#menu-panel').is_hidden())

    # ---------- Diseño ----------
    casilla = g.evaluate("() => { location.hash = 'agenda'; }"); g.wait_for_timeout(500)
    m = g.evaluate("() => { const e = document.querySelector('.ag-fila .tick i'); const s = getComputedStyle(e); return [e.offsetWidth, e.offsetHeight, s.borderRadius]; }")
    ok('casillas redondas de 24 px', m == [24, 24, '50%'], m)
    ok('barra: Inicio, Agenda, Notas, Compras, Claude y Más', g.evaluate("() => [...document.querySelectorAll('#nav button')].sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x).map((x) => x.textContent)") == ['Inicio', 'Agenda', 'Notas', 'Compras', 'Claude', 'Más'])
    apuntar('-' + 'https://ejemplo.com/' + 'a' * 200 + ' texto largo ' * 20)
    for tema in ['lila', 'noche', 'amarillo']:
        for letra in ['redonda', 'pixel', 'libro']:
            g.evaluate('([tema, letra]) => window.estiloApp.guardar({ tema, letra })', [tema, letra])
            for s in ['inicio', 'agenda', 'notas', 'compras', 'claude', 'perris', 'galeria', 'pegar', 'obsidian', 'estilo', 'sincronizacion', 'copia']:
                g.evaluate('(s) => { location.hash = s; }', s); g.wait_for_timeout(120)
                fuera = g.evaluate("""() => { const v = document.querySelector('.vista.activo'); return [...v.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > 390.5 || r.left < -0.5) && !e.closest('.claude-chips, .nota-adjunto'); }).map((e) => e.className || e.tagName).slice(0, 3).concat(document.documentElement.scrollWidth > 390 ? ['página'] : []); }""")
                if fuera: ok(f'sin desbordar a 390 px: {tema}/{letra}/{s}', False, fuera)
    ok('ninguna pantalla se sale a lo ancho (3 temas × 3 letras × 12 pantallas)', not any('desbordar' in e for e in errores))
    g.reload(); g.wait_for_timeout(500)
    ok('el estilo elegido se recuerda', g.evaluate("() => document.documentElement.dataset.tema + document.documentElement.dataset.letra") == 'amarillolibro')

    # ---------- Tema automático: noche de 22:00 a 7:00, sin mirar el modo del iPhone ----------
    for modo in ['light', 'dark']:
        c = b.new_context(service_workers='block', color_scheme=modo); r = c.new_page()
        r.clock.install(time='2026-12-31T21:59:00'); r.goto(U)
        tema = lambda: r.evaluate('() => document.documentElement.dataset.tema')
        vistos = [tema()]
        r.clock.run_for(90000); vistos.append(tema())                             # 22:00 con la app abierta
        for h in ['2027-01-01T06:59:00', '2027-01-01T07:00:00', '2027-01-01T15:00:00']:   # al volver a la app
            r.clock.set_system_time(h); r.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))"); vistos.append(tema())
        ok(f'tema por hora (iPhone en modo {modo})', vistos == ['lila', 'noche', 'noche', 'lila', 'lila'], vistos)
        c.close()

    # ---------- Todo lo que usa la app está en la lista sin conexión ----------
    faltan = g.evaluate("""async () => {
      const sw = await (await fetch('/sw.js')).text(); const lista = [...sw.match(/ARCHIVOS = \\[([\\s\\S]*?)\\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
      const rotos = []; for (const f of lista) if (!(await fetch('/' + f.replace('./', ''))).ok) rotos.push(f);
      const usados = performance.getEntriesByType('resource').map((r) => new URL(r.name)).filter((u) => u.origin === location.origin && /\\.(js|css|woff2)$/.test(u.pathname) && u.pathname !== '/sw.js').map((u) => u.pathname.slice(1));
      return { rotos, sinLista: [...new Set(usados)].filter((u) => !lista.includes(u)) }; }""")
    ok('sw.js lista todos los archivos', not faltan['rotos'] and not faltan['sinLista'], faltan)
    b.close()

print(f'\n{pasadas} pruebas correctas' + (f' · {len(errores)} FALLOS: {errores}' if errores else ''))
raise SystemExit(bool(errores))
